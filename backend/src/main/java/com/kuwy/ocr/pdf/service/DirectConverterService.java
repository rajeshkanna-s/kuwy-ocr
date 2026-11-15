package com.kuwy.ocr.pdf.service;

import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.pdf.service.PdfFileValidationHelper.ExpectedKind;
import org.apache.tika.Tika;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class DirectConverterService {

    private static final Logger log = LoggerFactory.getLogger(DirectConverterService.class);

    private final PdfProcessingEngine processingEngine;
    private final Tika tika = new Tika();

    @Value("${kuwy.ocr.upload-dir:${user.home}/.kuwy-ocr/uploads}")
    private String baseUploadDir;

    public record DirectConversionResult(
            File file,
            String fileName,
            MediaType mediaType,
            long durationMs,
            String textContent
    ) {}

    public DirectConverterService(PdfProcessingEngine processingEngine) {
        this.processingEngine = processingEngine;
    }

    private Path createSessionDir() throws IOException {
        String sessionUuid = UUID.randomUUID().toString();
        Path sessionDir = Paths.get(baseUploadDir, "direct-conversions", sessionUuid).toAbsolutePath().normalize();
        Files.createDirectories(sessionDir);
        return sessionDir;
    }

    private File saveValidated(MultipartFile mf, Path targetDir, int index, String defaultExt, ExpectedKind kind) throws IOException {
        try {
            return PdfFileValidationHelper.saveAndValidate(mf, targetDir, index, defaultExt, kind, tika).path().toFile();
        } catch (RuntimeException | IOException ex) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(targetDir);
            throw ex;
        }
    }

    private List<File> saveValidatedList(List<MultipartFile> files, Path targetDir, String defaultExt, ExpectedKind kind) throws IOException {
        if (files != null && files.size() > PdfFileValidationHelper.MAX_INPUT_FILES_PER_JOB) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(targetDir);
            throw new InvalidFileException("Too many input files uploaded (maximum " + PdfFileValidationHelper.MAX_INPUT_FILES_PER_JOB + ").");
        }
        List<File> list = new ArrayList<>();
        int count = 0;
        try {
            if (files != null) {
                for (MultipartFile mf : files) {
                    if (mf != null && !mf.isEmpty()) {
                        list.add(PdfFileValidationHelper.saveAndValidate(mf, targetDir, count++, defaultExt, kind, tika).path().toFile());
                    }
                }
            }
            return list;
        } catch (RuntimeException | IOException ex) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(targetDir);
            throw ex;
        }
    }

    public DirectConversionResult wordToPdf(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Word document file is required and cannot be empty.");
        }
        String originalFilename = file.getOriginalFilename();
        if (originalFilename != null && !originalFilename.toLowerCase().endsWith(".docx") && !originalFilename.toLowerCase().endsWith(".doc")) {
            throw new IllegalArgumentException("Invalid file format. Word converter only accepts .docx or .doc files.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".docx", ExpectedKind.WORD);
        String baseName = input.getName().replaceFirst("[.][^.]+$", "");
        File output = dir.resolve(baseName + ".pdf").toFile();

        processingEngine.wordToPdf(input, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult imagesToPdf(List<MultipartFile> files) throws IOException {
        if (files == null || files.isEmpty()) {
            throw new IllegalArgumentException("At least one image file (JPG, PNG, WebP) is required.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        List<File> inputs = saveValidatedList(files, dir, ".png", ExpectedKind.IMAGE);
        if (inputs.isEmpty()) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(dir);
            throw new IllegalArgumentException("At least one valid non-empty image file is required.");
        }
        File output = dir.resolve("converted_images.pdf").toFile();

        processingEngine.imagesToPdf(inputs, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult pdfToImages(MultipartFile file, String format, Integer dpi) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        String fmt = (format != null && !format.isBlank()) ? format.toLowerCase() : "jpg";
        int resolution = (dpi != null && dpi > 50 && dpi <= 300) ? dpi : 150;

        File output = processingEngine.pdfToImages(input, fmt, resolution, dir.toFile());
        MediaType mt = output.getName().toLowerCase().endsWith(".zip")
                ? MediaType.parseMediaType("application/zip")
                : (fmt.equals("png") ? MediaType.IMAGE_PNG : MediaType.IMAGE_JPEG);

        return new DirectConversionResult(output, output.getName(), mt, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult htmlToPdf(MultipartFile file, String htmlString) throws IOException {
        if ((file == null || file.isEmpty()) && (htmlString == null || htmlString.isBlank())) {
            throw new IllegalArgumentException("Either an HTML file or 'html' text parameter must be provided.");
        }
        if (htmlString != null && htmlString.getBytes(StandardCharsets.UTF_8).length > PdfFileValidationHelper.MAX_HTML_CONTENT_BYTES) {
            throw new InvalidFileException("HTML content exceeds maximum allowed size of 2MB.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = null;
        if (file != null && !file.isEmpty()) {
            input = saveValidated(file, dir, 0, ".html", ExpectedKind.HTML);
        }
        File output = dir.resolve("html_converted.pdf").toFile();

        processingEngine.htmlToPdf(input, htmlString, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult compressPdf(MultipartFile file) throws IOException {
        return compressPdf(file, "MEDIUM", null);
    }

    public DirectConversionResult compressPdf(MultipartFile file, String level, Integer compressionPercent) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required for compression.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("compressed_" + input.getName()).toFile();

        processingEngine.compress(input, level, compressionPercent, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult compressImages(List<MultipartFile> files, Float quality) throws IOException {
        if (files == null || files.isEmpty()) {
            throw new IllegalArgumentException("At least one image file is required for compression.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        List<File> inputs = saveValidatedList(files, dir, ".jpg", ExpectedKind.IMAGE);
        if (inputs.isEmpty()) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(dir);
            throw new IllegalArgumentException("At least one valid image is required for compression.");
        }
        float q = (quality != null && quality > 0.05f && quality <= 1.0f) ? quality : 0.7f;
        File output = processingEngine.compressImage(inputs, q, dir.toFile());

        MediaType mt = output.getName().toLowerCase().endsWith(".zip")
                ? MediaType.parseMediaType("application/zip")
                : MediaType.IMAGE_JPEG;

        return new DirectConversionResult(output, output.getName(), mt, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult mergePdfs(List<MultipartFile> files) throws IOException {
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        List<File> inputs = saveValidatedList(files, dir, ".pdf", ExpectedKind.PDF);
        if (inputs.size() < 2) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(dir);
            throw new IllegalArgumentException("At least two PDF files are required for merging.");
        }
        File output = dir.resolve("merged_document.pdf").toFile();

        processingEngine.merge(inputs, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult splitPdf(MultipartFile file, String pageRanges) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);

        File output = processingEngine.split(input, pageRanges, dir.toFile());
        MediaType mt = output.getName().toLowerCase().endsWith(".zip")
                ? MediaType.parseMediaType("application/zip")
                : MediaType.APPLICATION_PDF;

        return new DirectConversionResult(output, output.getName(), mt, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult cropPdf(MultipartFile file, Float top, Float bottom, Float left, Float right) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("cropped_" + input.getName()).toFile();

        processingEngine.cropPdf(input, top, bottom, left, right, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult rotatePdf(MultipartFile file, int degrees) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("rotated_" + degrees + "_" + input.getName()).toFile();

        processingEngine.rotate(input, degrees, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult deletePages(MultipartFile file, List<Integer> pages) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        if (pages == null || pages.isEmpty()) {
            throw new IllegalArgumentException("Parameter 'pages' is required to delete pages (e.g. 2,4).");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("deleted_pages_" + input.getName()).toFile();

        processingEngine.deletePages(input, pages, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult extractPages(MultipartFile file, List<Integer> pages) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        if (pages == null || pages.isEmpty()) {
            throw new IllegalArgumentException("Parameter 'pages' is required to extract pages (e.g. 1,3,5).");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("extracted_pages_" + input.getName()).toFile();

        processingEngine.extractPages(input, pages, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult organizePdf(MultipartFile file, String pageOrder, Integer rotationDegrees) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        if (pageOrder == null || pageOrder.isBlank()) {
            throw new IllegalArgumentException("Parameter 'order' is required to re-arrange pages (e.g. '3,1,2').");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("organized_" + input.getName()).toFile();

        processingEngine.organizePdf(input, pageOrder, rotationDegrees, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult protectPdf(MultipartFile file, String userPassword, String ownerPassword) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        if (userPassword == null || userPassword.isBlank()) {
            throw new IllegalArgumentException("Password is required to encrypt and protect the PDF.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("protected_" + input.getName()).toFile();

        processingEngine.protectPdf(input, userPassword, ownerPassword, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult unlockPdf(MultipartFile file, String password) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        if (password == null || password.isBlank()) {
            throw new IllegalArgumentException("Password is required to decrypt and unlock the PDF.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("unlocked_" + input.getName()).toFile();

        processingEngine.unlockPdf(input, password, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult watermarkPdf(MultipartFile file, String text, Float opacity, Integer fontSize) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException("Watermark text is required.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("watermarked_" + input.getName()).toFile();

        float op = (opacity != null) ? opacity : 0.35f;
        int size = (fontSize != null) ? fontSize : 50;

        processingEngine.addWatermark(input, text, op, size, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult addPageNumbers(MultipartFile file, String position, String format) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("numbered_" + input.getName()).toFile();

        String pos = (position != null && !position.isBlank()) ? position : "BOTTOM_CENTER";
        String fmt = (format != null && !format.isBlank()) ? format : "PAGE_X_OF_Y";

        processingEngine.addPageNumbers(input, pos, fmt, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult editPdf(MultipartFile file, String text, Float xPos, Float yPos, Integer fontSize, String colorHex, MultipartFile signatureFile) throws IOException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException("Text content is required for editing PDF.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File sig = (signatureFile != null && !signatureFile.isEmpty())
                ? saveValidated(signatureFile, dir, 1, ".png", ExpectedKind.IMAGE)
                : null;
        File output = dir.resolve("edited_" + input.getName()).toFile();

        processingEngine.editPdf(input, text, xPos, yPos, fontSize, colorHex, sig, output);
        return new DirectConversionResult(output, output.getName(), MediaType.APPLICATION_PDF, System.currentTimeMillis() - start, null);
    }

    public DirectConversionResult imageToText(List<MultipartFile> files, String language) throws Exception {
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        List<File> inputs = saveValidatedList(files, dir, ".png", ExpectedKind.IMAGE);
        if (inputs.isEmpty()) {
            PdfFileValidationHelper.deleteRecursivelyQuietly(dir);
            throw new IllegalArgumentException("At least one image is required for OCR.");
        }
        File output = dir.resolve("ocr_text.txt").toFile();
        String lang = (language != null && !language.isBlank()) ? language : "eng";

        processingEngine.imageToText(inputs, lang, output);
        String text = Files.exists(output.toPath()) ? Files.readString(output.toPath(), StandardCharsets.UTF_8) : "";
        return new DirectConversionResult(output, output.getName(), MediaType.TEXT_PLAIN, System.currentTimeMillis() - start, text);
    }

    public DirectConversionResult ocrPdf(MultipartFile file, String language) throws Exception {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("PDF file is required and cannot be empty.");
        }
        long start = System.currentTimeMillis();
        Path dir = createSessionDir();
        File input = saveValidated(file, dir, 0, ".pdf", ExpectedKind.PDF);
        File output = dir.resolve("ocr_extracted_text.txt").toFile();
        String lang = (language != null && !language.isBlank()) ? language : "eng";

        processingEngine.ocrPdf(input, lang, output);
        String text = Files.exists(output.toPath()) ? Files.readString(output.toPath(), StandardCharsets.UTF_8) : "";
        return new DirectConversionResult(output, output.getName(), MediaType.TEXT_PLAIN, System.currentTimeMillis() - start, text);
    }
}
