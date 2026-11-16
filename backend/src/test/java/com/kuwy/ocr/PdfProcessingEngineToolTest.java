package com.kuwy.ocr;

import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.ocr.OcrEngine;
import com.kuwy.ocr.pdf.service.PdfProcessingEngine;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.encryption.AccessPermission;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.apache.pdfbox.pdmodel.encryption.StandardProtectionPolicy;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mockito;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;

class PdfProcessingEngineToolTest {

    private PdfProcessingEngine engine;
    private OcrEngine mockOcr;

    @BeforeEach
    void setUp() throws Exception {
        mockOcr = Mockito.mock(OcrEngine.class);
        OcrResultDto dto = new OcrResultDto();
        dto.setFullText("Sample OCR Extracted Text");
        Mockito.when(mockOcr.process(any(File.class), anyString(), anyString())).thenReturn(dto);
        engine = new PdfProcessingEngine(mockOcr);
    }

    private File createSamplePdf(Path dir, String name, int pages) throws IOException {
        File pdfFile = dir.resolve(name).toFile();
        try (PDDocument doc = new PDDocument()) {
            for (int p = 1; p <= pages; p++) {
                PDPage page = new PDPage();
                doc.addPage(page);
                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    cs.beginText();
                    cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD), 14);
                    cs.newLineAtOffset(72, 700);
                    cs.showText("Kuwy Tools Sample Page " + p);
                    cs.endText();
                }
            }
            doc.save(pdfFile);
        }
        return pdfFile;
    }

    private File createSampleImage(Path dir, String name, int w, int h) throws IOException {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, w, h);
        g.setColor(new Color(220, 38, 38));
        g.fillOval(20, 20, w - 40, h - 40);
        g.dispose();
        File file = dir.resolve(name).toFile();
        ImageIO.write(img, "png", file);
        return file;
    }

    @Test
    void protect128And256AndUnlockWork(@TempDir Path tempDir) throws IOException {
        File input = createSamplePdf(tempDir, "plain.pdf", 1);

        File enc128 = tempDir.resolve("enc128.pdf").toFile();
        engine.protectPdf(input, "secret128", null, 128, enc128);
        assertTrue(enc128.exists());
        assertThrows(InvalidPasswordException.class, () -> Loader.loadPDF(enc128).close());

        File unlocked128 = tempDir.resolve("unlocked128.pdf").toFile();
        engine.unlockPdf(enc128, "secret128", unlocked128);
        try (PDDocument doc = Loader.loadPDF(unlocked128)) {
            assertEquals(1, doc.getNumberOfPages());
        }

        File enc256 = tempDir.resolve("enc256.pdf").toFile();
        engine.protectPdf(input, "secret256", "owner256", 256, enc256);
        assertTrue(enc256.exists());
        assertThrows(InvalidPasswordException.class, () -> Loader.loadPDF(enc256).close());

        File unlocked256 = tempDir.resolve("unlocked256.pdf").toFile();
        engine.unlockPdf(enc256, "secret256", unlocked256);
        try (PDDocument doc = Loader.loadPDF(unlocked256)) {
            assertEquals(1, doc.getNumberOfPages());
            assertFalse(doc.isEncrypted());
        }

        // Unprotected PDF must be rejected by both probe & unlockPdf
        assertFalse(engine.isPdfEncrypted(input));
        File rejectedOut = tempDir.resolve("should_not_exist.pdf").toFile();
        assertThrows(InvalidFileException.class, () -> engine.unlockPdf(input, "secret128", rejectedOut));
        assertFalse(rejectedOut.exists());

        // Wrong open password must be rejected
        assertTrue(engine.isPdfEncrypted(enc128));
        assertThrows(IllegalArgumentException.class, () -> engine.unlockPdf(enc128, "wrongpass", rejectedOut));

        // Owner-locked PDF (no open password) rejects wrong owner password and unlocks with valid owner password
        File ownerOnly = tempDir.resolve("owner_only.pdf").toFile();
        try (PDDocument doc = Loader.loadPDF(input)) {
            StandardProtectionPolicy ownerPolicy = new StandardProtectionPolicy("ownerKey99", "", new AccessPermission());
            ownerPolicy.setEncryptionKeyLength(128);
            doc.protect(ownerPolicy);
            doc.save(ownerOnly);
        }
        assertTrue(engine.isPdfEncrypted(ownerOnly));
        assertThrows(IllegalArgumentException.class, () -> engine.unlockPdf(ownerOnly, "wrongOwner", rejectedOut));
        File ownerUnlocked = tempDir.resolve("owner_unlocked.pdf").toFile();
        engine.unlockPdf(ownerOnly, "ownerKey99", ownerUnlocked);
        assertFalse(engine.isPdfEncrypted(ownerUnlocked));
    }

    @Test
    void ocrWithConfigurableDpiWorks(@TempDir Path tempDir) throws Exception {
        File input = createSamplePdf(tempDir, "scan.pdf", 2);
        File outText = tempDir.resolve("ocr_out.txt").toFile();

        engine.ocrPdf(input, "eng", 300, outText);

        assertTrue(outText.exists());
        String content = Files.readString(outText.toPath());
        assertTrue(content.contains("Page 1"));
        assertTrue(content.contains("Sample OCR Extracted Text"));
    }

    @Test
    void cropAndPdfToImagesAndCompressImageRespectParams(@TempDir Path tempDir) throws IOException {
        File input = createSamplePdf(tempDir, "multi.pdf", 2);

        File cropped = tempDir.resolve("cropped.pdf").toFile();
        engine.cropPdf(input, 72f, 72f, 72f, 72f, cropped);
        try (PDDocument orig = Loader.loadPDF(input);
             PDDocument crp = Loader.loadPDF(cropped)) {
            assertTrue(crp.getPage(0).getCropBox().getWidth() < orig.getPage(0).getMediaBox().getWidth());
        }

        Path lowDir = Files.createDirectories(tempDir.resolve("dpi72"));
        Path highDir = Files.createDirectories(tempDir.resolve("dpi200"));
        File zipLow = engine.pdfToImages(input, "png", 72, lowDir.toFile());
        File zipHigh = engine.pdfToImages(input, "png", 200, highDir.toFile());
        assertTrue(zipLow.exists() && zipHigh.exists());
        assertTrue(zipHigh.length() > zipLow.length());

        File sampleImg = createSampleImage(tempDir, "photo.png", 600, 600);
        Path imgLowComp = Files.createDirectories(tempDir.resolve("q85"));
        Path imgHighComp = Files.createDirectories(tempDir.resolve("q25"));
        File outHighQ = engine.compressImage(List.of(sampleImg), 0.85f, imgLowComp.toFile());
        File outLowQ = engine.compressImage(List.of(sampleImg), 0.25f, imgHighComp.toFile());
        assertTrue(outHighQ.exists() && outLowQ.exists());
        assertTrue(outLowQ.length() <= outHighQ.length());
    }

    @Test
    void renderPdfThumbnailsWithZeroMaxPagesReturnsMetadataOnlyPageCount(@TempDir Path tempDir) throws IOException {
        File pdf3 = createSamplePdf(tempDir, "three_pages.pdf", 3);
        var meta = engine.renderPdfThumbnails(pdf3, 0);
        assertEquals(3, meta.get("pageCount"));
        assertEquals(0, meta.get("renderedCount"));
        assertTrue(((List<?>) meta.get("pages")).isEmpty());
    }
}
