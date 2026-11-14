package com.kuwy.ocr.pdf.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.pdf.dto.PdfJobResponse;
import com.kuwy.ocr.pdf.dto.PdfToolParams;
import com.kuwy.ocr.pdf.model.PdfJob;
import com.kuwy.ocr.pdf.model.PdfJobFile;
import com.kuwy.ocr.pdf.model.PdfToolType;
import com.kuwy.ocr.pdf.repository.PdfJobFileRepository;
import com.kuwy.ocr.pdf.repository.PdfJobRepository;
import com.kuwy.ocr.service.AuditService;
import org.apache.tika.Tika;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

@Service
public class PdfJobService {

    private static final Logger log = LoggerFactory.getLogger(PdfJobService.class);

    private final PdfJobRepository jobRepository;
    private final PdfJobFileRepository jobFileRepository;
    private final PdfProcessingEngine processingEngine;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private final Tika tika = new Tika();

    @Value("${app.upload.dir:./uploads}")
    private String baseUploadDir;

    public PdfJobService(PdfJobRepository jobRepository,
                         PdfJobFileRepository jobFileRepository,
                         PdfProcessingEngine processingEngine,
                         AuditService auditService,
                         ObjectMapper objectMapper) {
        this.jobRepository = jobRepository;
        this.jobFileRepository = jobFileRepository;
        this.processingEngine = processingEngine;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    /**
     * Submit and queue a new PDF processing job.
     */
    public PdfJobResponse submitJob(PdfToolType toolType, List<MultipartFile> files, PdfToolParams params, String source, String ownerEmail) {
        boolean hasFiles = files != null && !files.isEmpty();
        boolean hasHtmlSnippet = toolType == PdfToolType.HTML_TO_PDF && params != null && params.getHtmlContent() != null && !params.getHtmlContent().isBlank();

        if (!hasFiles && !hasHtmlSnippet) {
            throw new IllegalArgumentException("At least one document file or input text is required for processing.");
        }

        String jobUuid = UUID.randomUUID().toString();
        int inputCount = hasFiles ? files.size() : 1;
        log.info("Creating PDF job [{} - {}] with {} input files", jobUuid, toolType.name(), inputCount);

        Path jobDir = Paths.get(baseUploadDir, "pdf-jobs", jobUuid).toAbsolutePath().normalize();
        Path inputDir = jobDir.resolve("inputs");
        Path outputDir = jobDir.resolve("output");

        try {
            Files.createDirectories(inputDir);
            Files.createDirectories(outputDir);
        } catch (IOException e) {
            throw new RuntimeException("Could not initialize storage directory for PDF job: " + e.getMessage(), e);
        }

        String paramsJson = null;
        try {
            if (params != null) {
                paramsJson = objectMapper.writeValueAsString(params);
            }
        } catch (Exception ignored) {}

        PdfJob job = PdfJob.builder()
                .jobUuid(jobUuid)
                .toolName(toolType.name())
                .status("QUEUED")
                .progress(10)
                .source(source != null ? source : "WEB")
                .ownerEmail(ownerEmail)
                .inputFileCount(inputCount)
                .parametersJson(paramsJson)
                .createdAt(LocalDateTime.now())
                .build();

        job = jobRepository.save(job);

        // Store each uploaded input file
        List<File> storedFiles = new ArrayList<>();
        int order = 0;

        if (hasFiles) {
            for (MultipartFile mf : files) {
                String originalName = mf.getOriginalFilename() != null ? mf.getOriginalFilename() : "file_" + order;
                String cleanName = originalName.replaceAll("[^a-zA-Z0-9._-]", "_");
                Path targetPath = inputDir.resolve(String.format("%02d_%s", order, cleanName));

                try {
                    Files.copy(mf.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
                    String detectedMime = tika.detect(targetPath.toFile());

                    PdfJobFile jobFile = PdfJobFile.builder()
                            .jobId(job.getId())
                            .fileRole("INPUT")
                            .originalName(originalName)
                            .storedPath(targetPath.toAbsolutePath().toString())
                            .fileSize(mf.getSize())
                            .mimeType(detectedMime)
                            .sortOrder(order++)
                            .createdAt(LocalDateTime.now())
                            .build();

                    jobFileRepository.save(jobFile);
                    storedFiles.add(targetPath.toFile());
                } catch (IOException e) {
                    throw new RuntimeException("Failed to save input file " + originalName + ": " + e.getMessage(), e);
                }
            }
        } else if (hasHtmlSnippet) {
            // Write direct HTML content into input file
            Path targetPath = inputDir.resolve("00_direct_input.html");
            try {
                Files.writeString(targetPath, params.getHtmlContent(), StandardCharsets.UTF_8);
                PdfJobFile jobFile = PdfJobFile.builder()
                        .jobId(job.getId())
                        .fileRole("INPUT")
                        .originalName("direct_input.html")
                        .storedPath(targetPath.toAbsolutePath().toString())
                        .fileSize(Files.size(targetPath))
                        .mimeType("text/html")
                        .sortOrder(0)
                        .createdAt(LocalDateTime.now())
                        .build();

                jobFileRepository.save(jobFile);
                storedFiles.add(targetPath.toFile());
            } catch (IOException e) {
                throw new RuntimeException("Failed to save HTML snippet: " + e.getMessage(), e);
            }
        }

        // Trigger asynchronous processing
        executeJobAsync(jobUuid, toolType, storedFiles, outputDir.toFile(), params);

        return mapToResponse(job);
    }

    @Async
    public CompletableFuture<Void> executeJobAsync(String jobUuid, PdfToolType toolType, List<File> inputFiles, File outputDir, PdfToolParams params) {
        long startTime = System.currentTimeMillis();
        log.info("Async execution started for PDF job: {}", jobUuid);

        try {
            jobRepository.updateProgress(jobUuid, 30, "PROCESSING");

            File resultFile = null;
            String defaultOutputName = "output_" + toolType.name().toLowerCase() + ".pdf";

            switch (toolType) {
                case MERGE -> {
                    resultFile = new File(outputDir, "merged_document.pdf");
                    processingEngine.merge(inputFiles, resultFile);
                }
                case SPLIT -> {
                    String ranges = params != null ? params.getPageRanges() : null;
                    resultFile = processingEngine.split(inputFiles.get(0), ranges, outputDir);
                }
                case ROTATE -> {
                    int degrees = (params != null && params.getDegrees() != null) ? params.getDegrees() : 90;
                    resultFile = new File(outputDir, "rotated_" + degrees + ".pdf");
                    processingEngine.rotate(inputFiles.get(0), degrees, resultFile);
                }
                case DELETE_PAGES -> {
                    List<Integer> pages = (params != null && params.getPages() != null) ? params.getPages() : List.of();
                    resultFile = new File(outputDir, "deleted_pages.pdf");
                    processingEngine.deletePages(inputFiles.get(0), pages, resultFile);
                }
                case EXTRACT_PAGES -> {
                    List<Integer> pages = (params != null && params.getPages() != null) ? params.getPages() : List.of(1);
                    resultFile = new File(outputDir, "extracted_pages.pdf");
                    processingEngine.extractPages(inputFiles.get(0), pages, resultFile);
                }
                case COMPRESS -> {
                    resultFile = new File(outputDir, "compressed_document.pdf");
                    processingEngine.compress(inputFiles.get(0), resultFile);
                }
                case WORD_TO_PDF -> {
                    resultFile = new File(outputDir, "word_converted.pdf");
                    processingEngine.wordToPdf(inputFiles.get(0), resultFile);
                }
                case IMAGES_TO_PDF -> {
                    resultFile = new File(outputDir, "images_converted.pdf");
                    processingEngine.imagesToPdf(inputFiles, resultFile);
                }
                case PDF_TO_IMAGES -> {
                    String fmt = (params != null && params.getImageFormat() != null) ? params.getImageFormat() : "jpg";
                    int dpi = (params != null && params.getDpi() != null) ? params.getDpi() : 150;
                    resultFile = processingEngine.pdfToImages(inputFiles.get(0), fmt, dpi, outputDir);
                }
                case WATERMARK -> {
                    String text = (params != null && params.getWatermarkText() != null) ? params.getWatermarkText() : "CONFIDENTIAL";
                    float opacity = (params != null && params.getWatermarkOpacity() != null) ? params.getWatermarkOpacity() : 0.35f;
                    int size = (params != null && params.getWatermarkFontSize() != null) ? params.getWatermarkFontSize() : 50;
                    resultFile = new File(outputDir, "watermarked_document.pdf");
                    processingEngine.addWatermark(inputFiles.get(0), text, opacity, size, resultFile);
                }
                case PAGE_NUMBERS -> {
                    String pos = (params != null && params.getPageNumberPosition() != null) ? params.getPageNumberPosition() : "BOTTOM_CENTER";
                    String fmt = (params != null && params.getPageNumberFormat() != null) ? params.getPageNumberFormat() : "PAGE_X_OF_Y";
                    resultFile = new File(outputDir, "numbered_document.pdf");
                    processingEngine.addPageNumbers(inputFiles.get(0), pos, fmt, resultFile);
                }
                case PROTECT -> {
                    String pwd = (params != null && params.getPassword() != null) ? params.getPassword() : "1234";
                    String ownerPwd = (params != null && params.getOwnerPassword() != null) ? params.getOwnerPassword() : pwd;
                    resultFile = new File(outputDir, "protected_document.pdf");
                    processingEngine.protectPdf(inputFiles.get(0), pwd, ownerPwd, resultFile);
                }
                case UNLOCK -> {
                    String pwd = (params != null && params.getPassword() != null) ? params.getPassword() : "";
                    resultFile = new File(outputDir, "unlocked_document.pdf");
                    processingEngine.unlockPdf(inputFiles.get(0), pwd, resultFile);
                }
                case OCR -> {
                    String lang = (params != null && params.getOcrLanguage() != null) ? params.getOcrLanguage() : "eng";
                    resultFile = new File(outputDir, "ocr_extracted_text.txt");
                    processingEngine.ocrPdf(inputFiles.get(0), lang, resultFile);
                }
                case CROP_PDF -> {
                    Float top = (params != null) ? params.getCropMarginTop() : null;
                    Float bottom = (params != null) ? params.getCropMarginBottom() : null;
                    Float left = (params != null) ? params.getCropMarginLeft() : null;
                    Float right = (params != null) ? params.getCropMarginRight() : null;
                    resultFile = new File(outputDir, "cropped_document.pdf");
                    processingEngine.cropPdf(inputFiles.get(0), top, bottom, left, right, resultFile);
                }
                case COMPRESS_IMAGE -> {
                    float q = (params != null && params.getImageQuality() != null) ? params.getImageQuality() : 0.7f;
                    resultFile = processingEngine.compressImage(inputFiles, q, outputDir);
                }
                case EDIT_PDF -> {
                    String txt = (params != null) ? params.getCustomText() : "Approved";
                    Float x = (params != null) ? params.getXPosition() : null;
                    Float y = (params != null) ? params.getYPosition() : null;
                    Integer size = (params != null) ? params.getCustomFontSize() : null;
                    String color = (params != null) ? params.getTextColor() : null;
                    File sig = (inputFiles.size() > 1) ? inputFiles.get(1) : null;
                    resultFile = new File(outputDir, "edited_document.pdf");
                    processingEngine.editPdf(inputFiles.get(0), txt, x, y, size, color, sig, resultFile);
                }
                case IMAGE_TO_TEXT -> {
                    String lang = (params != null && params.getOcrLanguage() != null) ? params.getOcrLanguage() : "eng";
                    resultFile = new File(outputDir, "extracted_text.txt");
                    processingEngine.imageToText(inputFiles, lang, resultFile);
                }
                case ORGANIZE_PDF -> {
                    String order = (params != null) ? params.getPageOrder() : null;
                    Integer rot = (params != null) ? params.getDegrees() : null;
                    resultFile = new File(outputDir, "organized_document.pdf");
                    processingEngine.organizePdf(inputFiles.get(0), order, rot, resultFile);
                }
                case HTML_TO_PDF -> {
                    String html = (params != null) ? params.getHtmlContent() : null;
                    File hFile = !inputFiles.isEmpty() ? inputFiles.get(0) : null;
                    resultFile = new File(outputDir, "html_converted.pdf");
                    processingEngine.htmlToPdf(hFile, html, resultFile);
                }
            }

            long duration = System.currentTimeMillis() - startTime;
            if (resultFile != null && resultFile.exists()) {
                jobRepository.markCompleted(jobUuid, resultFile.getName(), resultFile.getAbsolutePath(), resultFile.length(), duration);
                log.info("PDF job {} completed successfully in {} ms (output: {} bytes)", jobUuid, duration, resultFile.length());
            } else {
                jobRepository.markFailed(jobUuid, "Processing completed without generating expected output file.", duration);
            }
        } catch (Exception e) {
            long duration = System.currentTimeMillis() - startTime;
            log.error("Failed to execute PDF job {}: {}", jobUuid, e.getMessage(), e);
            jobRepository.markFailed(jobUuid, e.getMessage(), duration);
        }

        return CompletableFuture.completedFuture(null);
    }

    public PdfJobResponse getJobStatus(String jobUuid, String ownerEmail, boolean admin) {
        PdfJob job = jobRepository.findByUuidForOwner(jobUuid, ownerEmail, admin)
                .orElseThrow(() -> new RuntimeException("PDF job not found with UUID: " + jobUuid));
        return mapToResponse(job);
    }

    public File getJobOutputFile(String jobUuid, String ownerEmail, boolean admin) {
        PdfJob job = jobRepository.findByUuidForOwner(jobUuid, ownerEmail, admin)
                .orElseThrow(() -> new RuntimeException("PDF job not found with UUID: " + jobUuid));

        if (!"COMPLETED".equalsIgnoreCase(job.getStatus())) {
            throw new IllegalStateException("Job is currently in state '" + job.getStatus() + "' and output is not ready.");
        }

        if (job.getOutputFilePath() == null) {
            throw new IllegalStateException("Output file path is missing for job: " + jobUuid);
        }

        File file = new File(job.getOutputFilePath());
        if (!file.exists()) {
            throw new RuntimeException("Output file no longer exists on disk.");
        }
        return file;
    }

    public List<PdfJobResponse> listRecentJobs(int limit, String ownerEmail, boolean admin) {
        return jobRepository.findRecentJobsForOwner(Math.max(1, limit), ownerEmail, admin).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    private PdfJobResponse mapToResponse(PdfJob job) {
        PdfToolType type = PdfToolType.fromString(job.getToolName());
        long ms = job.getProcessingTimeMs();
        String duration = ms > 0 ? (ms < 1000 ? ms + "ms" : String.format("%.2fs", ms / 1000.0)) : "-";

        String downloadUrl = "COMPLETED".equalsIgnoreCase(job.getStatus())
                ? "/api/v1/jobs/" + job.getJobUuid() + "/download"
                : null;

        return PdfJobResponse.builder()
                .jobId(job.getJobUuid())
                .toolName(job.getToolName())
                .toolDisplayName(type.getDisplayName())
                .category(type.getCategory())
                .status(job.getStatus())
                .progress(job.getProgress())
                .inputFileCount(job.getInputFileCount())
                .outputFileName(job.getOutputFileName())
                .outputFileSize(job.getOutputFileSize())
                .outputFileFormattedSize(PdfJobResponse.formatFileSize(job.getOutputFileSize()))
                .downloadUrl(downloadUrl)
                .processingTimeMs(job.getProcessingTimeMs())
                .processingDuration(duration)
                .errorMessage(job.getErrorMessage())
                .createdAt(job.getCreatedAt())
                .completedAt(job.getCompletedAt())
                .build();
    }
}
