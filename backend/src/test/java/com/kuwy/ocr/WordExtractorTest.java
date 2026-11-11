package com.kuwy.ocr;

import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.extractor.WordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

public class WordExtractorTest {

    private WordExtractor wordExtractor;

    @BeforeEach
    void setUp() {
        wordExtractor = new WordExtractor();
    }

    @Test
    void testSupports() {
        assertTrue(wordExtractor.supports("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"));
        assertTrue(wordExtractor.supports("application/msword", "doc"));
        assertFalse(wordExtractor.supports("application/pdf", "pdf"));
        assertFalse(wordExtractor.supports("image/jpeg", "jpg"));
    }

    @Test
    void testExtractDocxWithParagraphsAndTable(@TempDir Path tempDir) throws IOException {
        Path docxPath = tempDir.resolve("agreement.docx");

        try (XWPFDocument document = new XWPFDocument();
             FileOutputStream out = new FileOutputStream(docxPath.toFile())) {

            XWPFParagraph p1 = document.createParagraph();
            XWPFRun r1 = p1.createRun();
            r1.setText("SERVICE AGREEMENT BETWEEN KUWY AND CLIENT");

            XWPFParagraph p2 = document.createParagraph();
            XWPFRun r2 = p2.createRun();
            r2.setText("Document ID: DOC-2026-X1 • Date: 11/11/2026");

            // Add table
            XWPFTable table = document.createTable();
            XWPFTableRow headerRow = table.getRow(0);
            headerRow.getCell(0).setText("Item");
            headerRow.addNewTableCell().setText("Price");

            XWPFTableRow dataRow = table.createRow();
            dataRow.getCell(0).setText("Enterprise License");
            dataRow.getCell(1).setText("INR 50,000");

            document.write(out);
        }

        File file = docxPath.toFile();
        OcrResultDto result = wordExtractor.extract(file, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "eng");

        assertNotNull(result);
        assertEquals("agreement.docx", result.getFileName());
        assertEquals(100.0, result.getAverageConfidence());
        assertTrue(result.getFullText().contains("SERVICE AGREEMENT"));
        assertTrue(result.getFullText().contains("DOC-2026-X1"));
        assertTrue(result.getFullText().contains("Enterprise License"));
        assertTrue(result.getFullText().contains("INR 50,000"));
        assertFalse(result.getPages().isEmpty());
    }
}

