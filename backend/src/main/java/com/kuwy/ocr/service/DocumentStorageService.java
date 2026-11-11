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
import java.util.UUID;

@Service
public class DocumentStorageService {

    private static final Logger log = LoggerFactory.getLogger(DocumentStorageService.class);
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

        // Path traversal sanitization
        String cleanName = Paths.get(originalFilename).getFileName().toString();
        cleanName = cleanName.replaceAll("[^a-zA-Z0-9._-]", "_");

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
            return destinationFile;
        } catch (IOException e) {
            throw new StorageException("Failed to store uploaded file " + cleanName, e);
        }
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

