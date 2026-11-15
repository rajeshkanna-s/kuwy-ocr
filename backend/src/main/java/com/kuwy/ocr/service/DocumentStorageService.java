package com.kuwy.ocr.service;

import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.exception.StorageException;
import org.apache.tika.Tika;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;

@Service
public class DocumentStorageService {

    private static final Logger log = LoggerFactory.getLogger(DocumentStorageService.class);
    private static final Set<String> ALLOWED_IMAGE_MIMES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/tiff",
            "image/bmp",
            "image/gif"
    );
    private static final Set<String> ALLOWED_TEXT_MIMES = Set.of(
            "text/plain",
            "text/csv",
            "text/tab-separated-values"
    );
    private static final Set<String> ALLOWED_WORD_MIMES = Set.of(
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/x-tika-msoffice",
            "application/x-tika-ooxml"
    );

    private final Path rootStorageLocation;
    private final OcrProperties ocrProperties;
    private final Tika tika = new Tika();

    public DocumentStorageService(OcrProperties ocrProperties) {
        this.ocrProperties = ocrProperties;
        this.rootStorageLocation = Paths.get(ocrProperties.getUploadDir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootStorageLocation);
        } catch (IOException e) {
            throw new StorageException("Could not initialize document storage folder at: " + rootStorageLocation, e);
        }
    }

    public String detectMimeType(Path path) {
        try {
            return tika.detect(path);
        } catch (IOException e) {
            log.warn("Tika MIME detection failed for path {}: {}", path, e.getMessage());
            return "application/octet-stream";
        }
    }

    public String getFileExtension(String filename) {
        if (filename == null || !filename.contains(".")) {
            return "";
        }
        return filename.substring(filename.lastIndexOf(".") + 1).toLowerCase();
    }

    public Path store(MultipartFile file) {
        if (file.isEmpty()) {
            throw new InvalidFileException("Cannot store empty file.");
        }

        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null || originalFilename.isBlank()) {
            originalFilename = "unnamed_document";
        }

        // Path traversal sanitization across Windows and Unix separators
        String normalizedName = originalFilename.replace('\\', '/');
        String cleanName = Paths.get(normalizedName).getFileName().toString();
        cleanName = cleanName.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (cleanName.equals(".") || cleanName.equals("..") || cleanName.isBlank()) {
            throw new InvalidFileException("Invalid filename provided.");
        }
        if (cleanName.length() > 160) {
            cleanName = cleanName.substring(cleanName.length() - 160);
        }

        String ext = getFileExtension(cleanName);
        if (!ocrProperties.getAllowedExtensions().contains(ext)) {
            throw new InvalidFileException("File extension ." + ext + " is not supported. Allowed: "
                    + ocrProperties.getAllowedExtensions());
        }

        String storedFilename = UUID.randomUUID() + "_" + cleanName;
        Path destinationFile = this.rootStorageLocation.resolve(storedFilename).normalize().toAbsolutePath();

        if (!destinationFile.getParent().equals(this.rootStorageLocation.toAbsolutePath())) {
            throw new StorageException("Cannot store file outside target directory (path traversal detected).");
        }

        try (InputStream inputStream = file.getInputStream()) {
            Files.copy(inputStream, destinationFile, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new StorageException("Failed to store uploaded file.", e);
        }

        // Strict Tika binary MIME inspection — block SVG/HTML/active script uploads completely
        String detectedMime = detectMimeType(destinationFile);
        boolean isAllowedMime = "application/pdf".equals(detectedMime)
                || ALLOWED_IMAGE_MIMES.contains(detectedMime)
                || ALLOWED_TEXT_MIMES.contains(detectedMime)
                || ALLOWED_WORD_MIMES.contains(detectedMime);

        if (!isAllowedMime) {
            deleteFile(destinationFile);
            throw new InvalidFileException("File content does not match allowed document types. Detected binary MIME: " + detectedMime);
        }

        // Cross-verify extension vs binary magic bytes to prevent masquerading
        if ("pdf".equals(ext) && !"application/pdf".equals(detectedMime)) {
            deleteFile(destinationFile);
            throw new InvalidFileException("File has .pdf extension but binary header is not valid PDF (detected: " + detectedMime + ").");
        }
        if (("doc".equals(ext) || "docx".equals(ext)) && !ALLOWED_WORD_MIMES.contains(detectedMime)) {
            deleteFile(destinationFile);
            throw new InvalidFileException("File has Word extension but binary header is not valid Word document (detected: " + detectedMime + ").");
        }
        if (("jpg".equals(ext) || "jpeg".equals(ext) || "png".equals(ext))
                && !ALLOWED_IMAGE_MIMES.contains(detectedMime)) {
            deleteFile(destinationFile);
            throw new InvalidFileException("File has image extension but binary header is not valid raster image (detected: " + detectedMime + ").");
        }
        if ("txt".equals(ext) && !ALLOWED_TEXT_MIMES.contains(detectedMime)) {
            deleteFile(destinationFile);
            throw new InvalidFileException("File has .txt extension but binary header is not valid plain text (detected: " + detectedMime + ").");
        }

        return destinationFile;
    }

    public void deleteFile(Path filePath) {
        if (filePath == null) return;
        try {
            Files.deleteIfExists(filePath);
        } catch (IOException e) {
            log.warn("Could not delete file at {}: {}", filePath, e.getMessage());
        }
    }
}

