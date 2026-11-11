package com.kuwy.ocr;

import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.extractor.PdfExtractor;
import com.kuwy.ocr.ocr.TesseractOcrEngine;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mockito;

import java.io.File;
import java.io.IOException;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

public class PdfExtractorTest {

    private PdfExtractor pdfExtractor;

    @BeforeEach
    void setUp() {
        TesseractOcrEngine mockEngine = Mockito.mock(TesseractOcrEngine.class);
        pdfExtractor = new PdfExtractor(mockEngine);
    }

    @Test
    void testSupports() {
        assertTrue(pdfExtractor.supports("application/pdf", "pdf"));
        assertFalse(pdfExtractor.supports("image/png", "png"));
        assertFalse(pdfExtractor.supports("text/plain", "txt"));
    }

    @Test
    void testExtractSinglePagePdf(@TempDir Path tempDir) throws IOException {
        Path pdfPath = tempDir.resolve("invoice.pdf");
        try (PDDocument document = new PDDocument()) {
            PDPage page = new PDPage();
            document.addPage(page);

            try (PDPageContentStream contentStream = new PDPageContentStream(document, page)) {
                contentStream.beginText();
                contentStream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD), 12);
                contentStream.newLineAtOffset(100, 700);
                contentStream.showText("INVOICE #98765 Total Due: 1500 USD");
                contentStream.endText();
            }
            document.save(pdfPath.toFile());
        }

        File file = pdfPath.toFile();
        OcrResultDto result = pdfExtractor.extract(file, "application/pdf", "eng");

        assertNotNull(result);
        assertEquals("invoice.pdf", result.getFileName());
        assertEquals(1, result.getTotalPages());
        assertTrue(result.getFullText().contains("INVOICE #98765"));
        assertTrue(result.getFullText().contains("1500 USD"));
        assertEquals(100.0, result.getAverageConfidence());
    }

    @Test
    void testExtractMultiPagePdf(@TempDir Path tempDir) throws IOException {
        Path pdfPath = tempDir.resolve("multipage.pdf");
        try (PDDocument document = new PDDocument()) {
            // Page 1
            PDPage page1 = new PDPage();
            document.addPage(page1);
            try (PDPageContentStream cs = new PDPageContentStream(document, page1)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                cs.newLineAtOffset(50, 700);
                cs.showText("Page 1: Contract Terms and Customer Information");
                cs.endText();
            }

            // Page 2
            PDPage page2 = new PDPage();
            document.addPage(page2);
            try (PDPageContentStream cs = new PDPageContentStream(document, page2)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                cs.newLineAtOffset(50, 700);
                cs.showText("Page 2: Signature and Authorization Schedule");
                cs.endText();
            }

            document.save(pdfPath.toFile());
        }

        File file = pdfPath.toFile();
        OcrResultDto result = pdfExtractor.extract(file, "application/pdf", "eng");

        assertNotNull(result);
        assertEquals(2, result.getTotalPages());
        assertEquals(2, result.getPages().size());
        assertTrue(result.getFullText().contains("Page 1: Contract Terms"));
        assertTrue(result.getFullText().contains("Page 2: Signature and Authorization"));
    }
}

