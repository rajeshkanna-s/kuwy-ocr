package com.kuwy.ocr.pdf.service;

import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.pdf.model.PdfToolType;
import org.apache.tika.Tika;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Comparator;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Shared multipart upload sanitizer, path-traversal guard, and binary Tika MIME validator
 * for synchronous and asynchronous PDF/image conversion endpoints.
 */
public final class PdfFileValidationHelper {

    private static final Logger log = LoggerFactory.getLogger(PdfFileValidationHelper.class);

    public static final int MAX_HTML_CONTENT_BYTES = 2 * 1024 * 1024;
    public static final int MAX_INPUT_FILES_PER_JOB = 100;

    public static final Set<String> ALLOWED_IMAGE_MIMES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif",
            "image/bmp",
            "image/tiff"
    );

    public static final Set<String> ALLOWED_WORD_MIMES = Set.of(
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/x-tika-msoffice",
            "application/x-tika-ooxml"
    );

    public static final Set<String> ALLOWED_HTML_MIMES = Set.of(
            "text/html",
            "text/plain",
            "application/xhtml+xml"
    );

    public enum ExpectedKind {
        PDF,
        IMAGE,
        WORD,
        HTML,
        IMAGE_OR_PDF
    }

    public record ValidatedStoredFile(Path path, String originalName, String detectedMime, long size) {}

    private PdfFileValidationHelper() {
    }

    public static ExpectedKind expectedKindFor(PdfToolType toolType) {
        return switch (toolType) {
            case IMAGES_TO_PDF, COMPRESS_IMAGE, IMAGE_TO_TEXT -> ExpectedKind.IMAGE;
            case WORD_TO_PDF -> ExpectedKind.WORD;
            case HTML_TO_PDF -> ExpectedKind.HTML;
            case PIPELINE -> ExpectedKind.IMAGE_OR_PDF;
            default -> ExpectedKind.PDF;
        };
    }

    public static ValidatedStoredFile saveAndValidate(
            MultipartFile mf,
            Path targetDir,
            int index,
            String defaultExt,
            ExpectedKind expectedKind,
            Tika tika) throws IOException {

        if (mf == null || mf.isEmpty()) {
            throw new InvalidFileException("Uploaded file cannot be empty.");
        }
        if (expectedKind == ExpectedKind.HTML && mf.getSize() > MAX_HTML_CONTENT_BYTES) {
            throw new InvalidFileException("HTML file exceeds maximum allowed size of 2MB.");
        }

        Path normalizedDir = targetDir.toAbsolutePath().normalize();
        String rawName = mf.getOriginalFilename();
        String fallbackName = "file_" + index + (defaultExt != null ? defaultExt : ".bin");

        String leaf = fallbackName;
        if (rawName != null && !rawName.isBlank()) {
            String unixified = rawName.replace('\\', '/');
            Path p = Paths.get(unixified).getFileName();
            if (p != null) {
                leaf = p.toString();
            }
        }

        String cleanName = leaf.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (cleanName.isBlank() || ".".equals(cleanName) || "..".equals(cleanName)) {
            cleanName = fallbackName;
        }
        if (cleanName.length() > 120) {
            cleanName = cleanName.substring(cleanName.length() - 120);
        }

        String uniqueName = String.format("%02d_%s", index, cleanName);
        Path targetPath = normalizedDir.resolve(uniqueName).normalize();
        if (!targetPath.startsWith(normalizedDir)) {
            throw new SecurityException("Cannot store file outside target directory.");
        }

        try (InputStream in = mf.getInputStream()) {
            Files.copy(in, targetPath, StandardCopyOption.REPLACE_EXISTING);
        }

        String detectedMime = tika.detect(targetPath.toFile());
        String lowerName = cleanName.toLowerCase(Locale.ROOT);

        boolean valid = switch (expectedKind) {
            case PDF -> "application/pdf".equals(detectedMime);
            case IMAGE -> ALLOWED_IMAGE_MIMES.contains(detectedMime) && !lowerName.endsWith(".svg");
            case WORD -> ALLOWED_WORD_MIMES.contains(detectedMime)
                    && (lowerName.endsWith(".docx") || lowerName.endsWith(".doc"));
            case HTML -> ALLOWED_HTML_MIMES.contains(detectedMime)
                    && (lowerName.endsWith(".html") || lowerName.endsWith(".htm") || lowerName.endsWith(".txt"));
            case IMAGE_OR_PDF -> "application/pdf".equals(detectedMime)
                    || (ALLOWED_IMAGE_MIMES.contains(detectedMime) && !lowerName.endsWith(".svg"));
        };

        if (!valid) {
            Files.deleteIfExists(targetPath);
            throw new InvalidFileException(
                    "Invalid file type for operation (expected " + expectedKind + ", detected " + detectedMime + ").");
        }

        return new ValidatedStoredFile(targetPath, leaf, detectedMime, mf.getSize());
    }

    public static void deleteRecursivelyQuietly(Path root) {
        if (root == null || !Files.exists(root)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(root)) {
            walk.sorted(Comparator.reverseOrder())
                    .forEach(p -> {
                        try {
                            Files.deleteIfExists(p);
                        } catch (IOException e) {
                            log.debug("Failed deleting temp path {}: {}", p, e.getMessage());
                        }
                    });
        } catch (IOException e) {
            log.debug("Failed traversing temp dir {}: {}", root, e.getMessage());
        }
    }
}
