package com.kuwy.ocr;

import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.service.DocumentStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

public class DocumentStorageServiceTest {

    private DocumentStorageService storageService;

    @BeforeEach
    void setUp(@TempDir Path tempDir) {
        OcrProperties properties = new OcrProperties();
        properties.setUploadDir(tempDir.toString());
        storageService = new DocumentStorageService(properties);
    }

    @Test
    void testStoreValidFile() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "receipt.png",
                "image/png",
                new byte[]{1, 2, 3, 4}
        );

        Path stored = storageService.store(file);
        assertNotNull(stored);
        assertTrue(stored.getFileName().toString().contains("receipt.png"));
    }

    @Test
    void testUnsupportedExtensionThrowsException() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "malicious.exe",
                "application/octet-stream",
                new byte[]{1, 2, 3}
        );

        assertThrows(InvalidFileException.class, () -> storageService.store(file));
    }

    @Test
    void testEmptyFileThrowsException() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "empty.txt",
                "text/plain",
                new byte[]{}
        );

        assertThrows(InvalidFileException.class, () -> storageService.store(file));
    }
}

