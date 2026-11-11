package com.kuwy.ocr;

import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.service.DocumentStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

public class DocumentStorageServiceTest {

    private DocumentStorageService storageService;

    // Standard PNG header bytes (\x89PNG\r\n\x1a\n)
    private static final byte[] VALID_PNG_BYTES = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
            0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
            0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, (byte) 0xC4, (byte) 0x89
    };

    @BeforeEach
    void setUp(@TempDir Path tempDir) {
        OcrProperties properties = new OcrProperties();
        properties.setUploadDir(tempDir.toString());
        storageService = new DocumentStorageService(properties);
    }

    @Test
    void testStoreValidImageFile() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "receipt.png",
                "image/png",
                VALID_PNG_BYTES
        );

        Path stored = storageService.store(file);
        assertNotNull(stored);
        assertTrue(stored.getFileName().toString().contains("receipt.png"));
    }

    @Test
    void testStoreValidTextFile() {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "notes.txt",
                "text/plain",
                "This is a genuine plain text document.".getBytes(StandardCharsets.UTF_8)
        );

        Path stored = storageService.store(file);
        assertNotNull(stored);
        assertTrue(stored.getFileName().toString().contains("notes.txt"));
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
    void testSpoofedExecutableDisguisedAsPdfThrowsException() {
        // MZ executable header disguised as invoice.pdf
        byte[] dosExecutableHeader = new byte[]{'M', 'Z', (byte) 0x90, 0x00, 0x03, 0x00, 0x00, 0x00};
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "invoice.pdf",
                "application/pdf",
                dosExecutableHeader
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
