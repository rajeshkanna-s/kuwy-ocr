package com.kuwy.ocr;

import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.extractor.PlainTextExtractor;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

public class PlainTextExtractorTest {

    private final PlainTextExtractor extractor = new PlainTextExtractor();

    @Test
    void testSupports() {
        assertTrue(extractor.supports("text/plain", "txt"));
        assertFalse(extractor.supports("application/pdf", "pdf"));
    }

    @Test
    void testExtractTextFile(@TempDir Path tempDir) throws IOException {
        Path txtFile = tempDir.resolve("sample.txt");
        String sampleText = "Invoice Number: INV-9876\nTotal Amount: $250.00\nCustomer: John Doe";
        Files.writeString(txtFile, sampleText);

        File file = txtFile.toFile();
        OcrResultDto result = extractor.extract(file, "text/plain", "eng");

        assertNotNull(result);
        assertEquals("sample.txt", result.getFileName());
        assertEquals(100.0, result.getAverageConfidence());
        assertTrue(result.getFullText().contains("INV-9876"));
        assertEquals(1, result.getTotalPages());
        assertEquals(1, result.getPages().size());
        assertFalse(result.getPages().get(0).getBlocks().isEmpty());
    }
}

