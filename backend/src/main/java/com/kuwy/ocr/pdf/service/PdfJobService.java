package com.kuwy.ocr.pdf.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.exception.ResourceNotFoundException;
import com.kuwy.ocr.pdf.dto.PdfJobResponse;
import com.kuwy.ocr.pdf.dto.PdfToolParams;
import com.kuwy.ocr.pdf.model.PdfJob;
import com.kuwy.ocr.pdf.model.PdfJobFile;
import com.kuwy.ocr.pdf.model.PdfToolType;
import com.kuwy.ocr.pdf.repository.PdfJobFileRepository;
import com.kuwy.ocr.pdf.repository.PdfJobRepository;
import com.kuwy.ocr.security.SecuritySanitizer;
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

    @Value("${kuwy.ocr.upload-dir:${user.home}/.kuwy-ocr/uploads}")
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
        if (hasFiles && files.size() > PdfFileValidationHelper.MAX_INPUT_FILES_PER_JOB) {
            throw new InvalidFileException("Too many input files uploaded (maximum " + PdfFileValidationHelper.MAX_INPUT_FILES_PER_JOB + " per job).");
        }
        if (hasHtmlSnippet && params.getHtmlContent().getBytes(StandardCharsets.UTF_8).length > PdfFileValidationHelper.MAX_HTML_CONTENT_BYTES) {
            throw new InvalidFileException("HTML content exceeds maximum allowed size of 2MB.");
        }

        String jobUuid = UUID.randomUUID().toString();
        int inputCount = hasFiles ? files.size() : 1;
        log.info("Creating PDF job [{} - {}] with {} input files", jobUuid, toolType.name(), inputCount);

        Path jobDir = Paths.get(baseUploadDir, "pdf-jobs", jobUuid).toAbsolutePath().normalize();
        Path inputDir = jobDir.resolve("inputs").normalize();
        Path outputDir = jobDir.resolve("output").normalize();

        try {
            Files.createDirectories(inputDir);
            Files.createDirectories(outputDir);
        } catch (IOException e) {
            throw new RuntimeException("Could not initialize storage directory for PDF job.", e);
        }

        List<PdfFileValidationHelper.ValidatedStoredFile> validatedInputs = new ArrayList<>();
        List<File> storedFiles = new ArrayList<>();

        try {
            if (hasFiles) {
                int order = 0;
                for (MultipartFile mf : files) {
                    PdfFileValidationHelper.ExpectedKind expectedKind =
                            (toolType == PdfToolType.EDIT_PDF && order > 0)
                                    ? PdfFileValidationHelper.ExpectedKind.IMAGE
                                    : PdfFileValidationHelper.expectedKindFor(toolType);
                    PdfFileValidationHelper.ValidatedStoredFile stored =
                            PdfFileValidationHelper.saveAndValidate(mf, inputDir, order++, null, expectedKind, tika);
                    validatedInputs.add(stored);
                    storedFiles.add(stored.path().toFile());
                }
                if (toolType == PdfToolType.UNLOCK && !storedFiles.isEmpty()) {
                    if (!processingEngine.isPdfEncrypted(storedFiles.get(0))) {
                        throw new InvalidFileException(
                                "This PDF is not password protected. Unlock PDF only accepts password-protected PDFs.");
                    }
                }
            } else if (hasHtmlSnippet) {
                Path targetPath = inputDir.resolve("00_direct_input.html");
                Files.writeString(targetPath, params.getHtmlContent(), StandardCharsets.UTF_8);
                validatedInputs.add(new PdfFileValidationHelper.ValidatedStoredFile(
                        targetPath, "direct_input.html", "text/html", Files.size(targetPath)));
                storedFiles.add(targetPath.toFile());
            }
        } catch (InvalidFileException | SecurityException e) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(jobDir);
            throw e;
        } catch (IOException e) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(jobDir);
            throw new RuntimeException("Failed to store job input files.", e);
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
                .source(SecuritySanitizer.sanitizeClientSource(source, "WEB"))
                .ownerEmail(ownerEmail)
                .inputFileCount(inputCount)
                .parametersJson(paramsJson)
                .createdAt(LocalDateTime.now())
                .build();

        job = jobRepository.save(job);

        for (int i = 0; i < validatedInputs.size(); i++) {
            PdfFileValidationHelper.ValidatedStoredFile vf = validatedInputs.get(i);
            PdfJobFile jobFile = PdfJobFile.builder()
                    .jobId(job.getId())
                    .fileRole("INPUT")
                    .originalName(vf.originalName())
                    .storedPath(vf.path().toAbsolutePath().toString())
                    .fileSize(vf.size())
                    .mimeType(vf.detectedMime())
                    .sortOrder(i)
                    .createdAt(LocalDateTime.now())
                    .build();
            jobFileRepository.save(jobFile);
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
                    String level = (params != null && params.getCompressionLevel() != null) ? params.getCompressionLevel() : "MEDIUM";
                    Integer pct = (params != null) ? params.getCompressionPercent() : null;
                    resultFile = new File(outputDir, "compressed_document.pdf");
                    processingEngine.compress(inputFiles.get(0), level, pct, resultFile);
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
                    resultFile = new File(outputDir, "watermarked_document.pdf");
                    processingEngine.addWatermarkAdvanced(inputFiles.get(0), params, resultFile);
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
                    int bits = (params != null && params.getEncryptionBits() != null) ? params.getEncryptionBits() : 128;
                    resultFile = new File(outputDir, "protected_document.pdf");
                    processingEngine.protectPdf(inputFiles.get(0), pwd, ownerPwd, bits, resultFile);
                }
                case UNLOCK -> {
                    String pwd = (params != null && params.getPassword() != null) ? params.getPassword() : "";
                    resultFile = new File(outputDir, "unlocked_document.pdf");
                    processingEngine.unlockPdf(inputFiles.get(0), pwd, resultFile);
                }
                case OCR -> {
                    String lang = (params != null && params.getOcrLanguage() != null) ? params.getOcrLanguage() : "eng";
                    int dpi = (params != null && params.getDpi() != null) ? params.getDpi() : 200;
                    resultFile = new File(outputDir, "ocr_extracted_text.txt");
                    processingEngine.ocrPdf(inputFiles.get(0), lang, dpi, resultFile);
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
                    File sig = (inputFiles.size() > 1) ? inputFiles.get(1) : null;
                    resultFile = new File(outputDir, "edited_document.pdf");
                    processingEngine.editPdfAdvanced(inputFiles.get(0), params, sig, resultFile);
                }
                case PIPELINE -> {
                    resultFile = processingEngine.executePipeline(inputFiles, params, outputDir);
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
            jobRepository.markFailed(jobUuid, SecuritySanitizer.sanitizeErrorMessage(e.getMessage(), "PDF processing failed."), duration);
        } finally {
            if (!inputFiles.isEmpty()) {
                Path inputDir = inputFiles.get(0).toPath().toAbsolutePath().getParent();
                if (inputDir != null && "inputs".equals(inputDir.getFileName().toString())) {
                    PdfFileValidationHelper.deleteRecursivelyQuietly(inputDir);
                }
            }
        }

        return CompletableFuture.completedFuture(null);
    }

    public PdfJobResponse getJobStatus(String jobUuid, String ownerEmail, boolean admin) {
        PdfJob job = jobRepository.findByUuidForOwner(jobUuid, ownerEmail, admin)
                .orElseThrow(() -> new ResourceNotFoundException("PDF job not found with UUID: " + jobUuid));
        return mapToResponse(job);
    }

    public File getJobOutputFile(String jobUuid, String ownerEmail, boolean admin) {
        PdfJob job = jobRepository.findByUuidForOwner(jobUuid, ownerEmail, admin)
                .orElseThrow(() -> new ResourceNotFoundException("PDF job not found with UUID: " + jobUuid));

        if (!"COMPLETED".equalsIgnoreCase(job.getStatus())) {
            throw new IllegalStateException("Job is currently in state '" + job.getStatus() + "' and output is not ready.");
        }

        if (job.getOutputFilePath() == null) {
            throw new IllegalStateException("Output file path is missing for job: " + jobUuid);
        }

        File file = new File(job.getOutputFilePath());
        if (!file.exists()) {
            throw new ResourceNotFoundException("Output file no longer exists on disk.");
        }
        return file;
    }

    public List<PdfJobResponse> listRecentJobs(int limit, String ownerEmail, boolean admin) {
        int clamped = SecuritySanitizer.clampLimit(limit, 1, 200);
        return jobRepository.findRecentJobsForOwner(clamped, ownerEmail, admin).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @FunctionalInterface
    private interface TempPdfFunction<T> {
        T apply(File pdfFile) throws IOException;
    }

    private <T> T withValidatedTempPdf(MultipartFile file, String prefix, String emptyMsg, TempPdfFunction<T> fn) {
        if (file == null || file.isEmpty()) {
            throw new InvalidFileException(emptyMsg);
        }
        Path tempDir = null;
        try {
            tempDir = Files.createTempDirectory(prefix);
            PdfFileValidationHelper.ValidatedStoredFile stored = PdfFileValidationHelper.saveAndValidate(
                    file, tempDir, 0, ".pdf", PdfFileValidationHelper.ExpectedKind.PDF, tika);
            return fn.apply(stored.path().toFile());
        } catch (InvalidFileException e) {
            throw e;
        } catch (IOException e) {
            throw new RuntimeException("Failed to inspect PDF file: " + e.getMessage(), e);
        } finally {
            if (tempDir != null) {
                PdfFileValidationHelper.deleteRecursivelyQuietly(tempDir);
            }
        }
    }

    public Map<String, Object> checkPdfEncrypted(MultipartFile file) {
        boolean encrypted = withValidatedTempPdf(
                file,
                "kuwy_enc_",
                "PDF file is required to check encryption status.",
                processingEngine::isPdfEncrypted);
        return Map.of("encrypted", encrypted);
    }

    public Map<String, Object> renderThumbnailsForUpload(MultipartFile file, int maxPages) {
        return withValidatedTempPdf(
                file,
                "kuwy_thumb_",
                "PDF file is required for thumbnail rendering.",
                pdf -> processingEngine.renderPdfThumbnails(pdf, maxPages));
    }

    private PdfJobResponse mapToResponse(PdfJob job) {
        PdfToolType type = PdfToolType.fromString(job.getToolName());
        long ms = job.getProcessingTimeMs();
        String duration = ms > 0 ? (ms < 1000 ? ms + "ms" : String.format("%.2fs", ms / 1000.0)) : "-";

        String downloadUrl = "COMPLETED".equalsIgnoreCase(job.getStatus())
                ? "/api/v1/jobs/" + job.getJobUuid() + "/download"
                : null;

        long inSize = jobFileRepository.sumInputSizeByJobId(job.getId());

        return PdfJobResponse.builder()
                .jobId(job.getJobUuid())
                .toolName(job.getToolName())
                .toolDisplayName(type.getDisplayName())
                .category(type.getCategory())
                .status(job.getStatus())
                .progress(job.getProgress())
                .inputFileCount(job.getInputFileCount())
                .inputFileSize(inSize)
                .inputFileFormattedSize(PdfJobResponse.formatFileSize(inSize))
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
