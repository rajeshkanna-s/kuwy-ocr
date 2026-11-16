package com.kuwy.ocr;

import com.kuwy.ocr.auth.service.EmailNotificationService;
import com.kuwy.ocr.dto.ExtractedFieldsDto;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.extractor.DocumentFieldParser;
import com.kuwy.ocr.model.DocumentType;
import com.kuwy.ocr.ocr.ImagePreProcessor;
import com.kuwy.ocr.pdf.dto.PdfToolParams;
import com.kuwy.ocr.pdf.service.PdfProcessingEngine;
import com.kuwy.ocr.service.DocumentService;
import com.kuwy.ocr.validator.DocumentValidator;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class EnterpriseFeaturesTest {

    private final DocumentValidator validator = new DocumentValidator();
    private final DocumentFieldParser parser = new DocumentFieldParser();
    private final ImagePreProcessor preProcessor = new ImagePreProcessor();

    @Test
    void testVerhoeffAadhaarChecksumValidation() {
        // Verify that for prefix "2341 2345 123", exactly 1 of the 10 possible check digits (0-9) is valid
        int validCount = 0;
        String validAadhaar = null;
        String invalidAadhaar = null;
        for (int d = 0; d <= 9; d++) {
            String candidate = "2341 2345 123" + d;
            if (DocumentValidator.isValidVerhoeffAadhaar(candidate)) {
                validCount++;
                validAadhaar = candidate;
            } else {
                invalidAadhaar = candidate;
            }
        }
        assertEquals(1, validCount);
        assertTrue(DocumentValidator.isValidVerhoeffAadhaar(validAadhaar));
        assertFalse(DocumentValidator.isValidVerhoeffAadhaar(invalidAadhaar));
        // Cannot start with 0 or 1
        assertFalse(DocumentValidator.isValidVerhoeffAadhaar("1234 5678 9012"));
    }

    @Test
    void testPanStructureAndHolderCategoryValidation() {
        assertTrue(validator.isValidPanStructure("ABCPD1234F"));
        assertTrue(validator.isValidPanStructure("ABCCD1234F"));
        assertFalse(validator.isValidPanStructure("ABCDD1234F"));
    }

    @Test
    void testIndianStateCodeValidationForRcAndDl() {
        assertTrue(validator.hasValidIndianStateCode("TN09AB1234"));
        assertTrue(validator.hasValidIndianStateCode("MH-12-DE-1433"));
        assertTrue(validator.hasValidIndianStateCode("DL01 20210012345"));
        assertFalse(validator.hasValidIndianStateCode("ZZ09AB1234"));
    }

    @Test
    void testAutoDetectDocumentTypeMode() {
        String panText = "INCOME TAX DEPARTMENT\nGOVT. OF INDIA\nPermanent Account Number Card\nABCPD1234F\nName\nRAJESH KUMAR\nDate of Birth\n12/05/1990";
        ExtractedFieldsDto parsedPan = parser.parse(panText, DocumentType.AUTO);
        assertEquals(DocumentType.PAN_CARD, parsedPan.getDocumentType());
        assertEquals("ABCPD1234F", parsedPan.getId());

        String aadhaarText = "Government of India\nUnique Identification Authority of India\nRajesh Kumar\nDOB: 12/05/1990\nMALE\n2341 2345 1236";
        ExtractedFieldsDto parsedAadhaar = parser.parse(aadhaarText, DocumentType.AUTO);
        assertEquals(DocumentType.AADHAR_CARD, parsedAadhaar.getDocumentType());
    }

    @Test
    void testDeskewAndAdaptiveEnhanceImagePreProcessor() {
        BufferedImage synthetic = new BufferedImage(320, 180, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = synthetic.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, 320, 180);
        g.setColor(Color.BLACK);
        g.drawString("KUWY AUTO FINANCE OCR TEST", 30, 90);
        g.dispose();

        BufferedImage enhanced = preProcessor.deskewAndAdaptiveEnhance(synthetic);
        assertNotNull(enhanced);
        assertTrue(enhanced.getWidth() >= 320);
    }

    @Test
    void testEmailNotificationOutboxFallback() {
        EmailNotificationService emailService = new EmailNotificationService();
        emailService.sendOtpEmail("tester@kuwy.in", "Tester", "654321", "Signup Verification");
        assertNotNull(emailService.getLatestOutboxRecord("tester@kuwy.in"));
        assertEquals("654321", emailService.getLatestOutboxRecord("tester@kuwy.in").code());
    }

    @Test
    void testPdfThumbnailsAndOrganizePerPageRotation(@TempDir Path tempDir) throws Exception {
        PdfProcessingEngine engine = new PdfProcessingEngine(null);
        File inputPdf = tempDir.resolve("sample_3pages.pdf").toFile();
        try (PDDocument doc = new PDDocument()) {
            doc.addPage(new PDPage(PDRectangle.A4));
            doc.addPage(new PDPage(PDRectangle.A4));
            doc.addPage(new PDPage(PDRectangle.A4));
            doc.save(inputPdf);
        }

        Map<String, Object> thumbRes = engine.renderPdfThumbnails(inputPdf, 10);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> thumbs = (List<Map<String, Object>>) thumbRes.get("pages");
        assertEquals(3, thumbs.size());
        assertTrue(thumbs.get(0).get("thumbnailDataUrl").toString().startsWith("data:image/jpeg;base64,"));

        File organizedPdf = tempDir.resolve("organized.pdf").toFile();
        engine.organizePdf(inputPdf, "3:90,1:180", 0, organizedPdf);
        try (PDDocument outDoc = Loader.loadPDF(organizedPdf)) {
            assertEquals(2, outDoc.getNumberOfPages());
            assertEquals(90, outDoc.getPage(0).getRotation());
            assertEquals(180, outDoc.getPage(1).getRotation());
        }
    }

    @Test
    void testEditPdfAdvancedWithCanvasSignatureAndRedactions(@TempDir Path tempDir) throws Exception {
        PdfProcessingEngine engine = new PdfProcessingEngine(null);
        File inputPdf = tempDir.resolve("edit_source.pdf").toFile();
        try (PDDocument doc = new PDDocument()) {
            doc.addPage(new PDPage(PDRectangle.A4));
            doc.save(inputPdf);
        }

        BufferedImage sigImg = new BufferedImage(120, 40, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = sigImg.createGraphics();
        g.setColor(Color.BLUE);
        g.drawLine(5, 20, 115, 20);
        g.dispose();
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageIO.write(sigImg, "png", baos);
        String sigDataUrl = "data:image/png;base64," + Base64.getEncoder().encodeToString(baos.toByteArray());

        PdfToolParams params = PdfToolParams.builder()
                .customText("VERIFIED BY KUWY CREDIT DESK")
                .xPosition(60f)
                .yPosition(720f)
                .customFontSize(14)
                .textColor("#1E293B")
                .signatureDataUrl(sigDataUrl)
                .signatureX(60f)
                .signatureY(640f)
                .signatureWidth(140f)
                .signatureHeight(45f)
                .targetPage(1)
                .redactionBoxes("1,50,500,180,28;1,50,450,180,28")
                .build();

        File editedPdf = tempDir.resolve("edited_out.pdf").toFile();
        engine.editPdfAdvanced(inputPdf, params, null, editedPdf);
        assertTrue(editedPdf.exists());
        assertTrue(editedPdf.length() > inputPdf.length());
    }

    @Test
    void testEditPdfMultiPageTextAnnotationsAndMultiline(@TempDir Path tempDir) throws Exception {
        PdfProcessingEngine engine = new PdfProcessingEngine(null);
        File inputPdf = tempDir.resolve("two_pages.pdf").toFile();
        try (PDDocument doc = new PDDocument()) {
            doc.addPage(new PDPage(PDRectangle.A4));
            doc.addPage(new PDPage(PDRectangle.A4));
            doc.save(inputPdf);
        }

        String annotationsJson = "["
                + "{\"page\":1,\"text\":\"Line One\\nLine Two\",\"x\":70,\"y\":700,\"fontSize\":14,\"color\":\"#111827\"},"
                + "{\"page\":2,\"text\":\"Page Two Note\",\"x\":90,\"y\":650,\"fontSize\":16,\"color\":\"#DC2626\"}"
                + "]";

        PdfToolParams params = PdfToolParams.builder()
                .textAnnotations(annotationsJson)
                .targetPage(1)
                .build();

        File editedPdf = tempDir.resolve("edited_multi.pdf").toFile();
        engine.editPdfAdvanced(inputPdf, params, null, editedPdf);
        assertTrue(editedPdf.exists());

        try (PDDocument out = Loader.loadPDF(editedPdf)) {
            PDFTextStripper p1Stripper = new PDFTextStripper();
            p1Stripper.setStartPage(1);
            p1Stripper.setEndPage(1);
            String page1Text = p1Stripper.getText(out);
            assertTrue(page1Text.contains("Line One"));
            assertTrue(page1Text.contains("Line Two"));

            PDFTextStripper p2Stripper = new PDFTextStripper();
            p2Stripper.setStartPage(2);
            p2Stripper.setEndPage(2);
            String page2Text = p2Stripper.getText(out);
            assertTrue(page2Text.contains("Page Two Note"));
        }
    }

    @Test
    void testMultiStepPdfPipelineExecution(@TempDir Path tempDir) throws Exception {
        PdfProcessingEngine engine = new PdfProcessingEngine(null);
        File pdf1 = tempDir.resolve("p1.pdf").toFile();
        File pdf2 = tempDir.resolve("p2.pdf").toFile();
        try (PDDocument d1 = new PDDocument()) {
            d1.addPage(new PDPage(PDRectangle.A4));
            d1.save(pdf1);
        }
        try (PDDocument d2 = new PDDocument()) {
            d2.addPage(new PDPage(PDRectangle.A4));
            d2.save(pdf2);
        }

        PdfToolParams pipelineParams = PdfToolParams.builder()
                .pipelineSteps("MERGE,COMPRESS,WATERMARK,PAGE_NUMBERS")
                .compressionLevel("MEDIUM")
                .watermarkText("KUWY CONFIDENTIAL")
                .watermarkOpacity(0.25f)
                .pageNumberPosition("BOTTOM_RIGHT")
                .build();

        File finalOut = engine.executePipeline(List.of(pdf1, pdf2), pipelineParams, tempDir.toFile());
        assertTrue(finalOut.exists());
        try (PDDocument mergedOut = Loader.loadPDF(finalOut)) {
            assertEquals(2, mergedOut.getNumberOfPages());
        }
    }

    @Test
    void testPipelineHonorsCustomCompressionRotateWatermarkAndPageNumberFormat(@TempDir Path tempDir) throws Exception {
        PdfProcessingEngine engine = new PdfProcessingEngine(null);
        File pdf1 = tempDir.resolve("custom_pipe.pdf").toFile();
        try (PDDocument d1 = new PDDocument()) {
            d1.addPage(new PDPage(PDRectangle.A4));
            d1.save(pdf1);
        }

        PdfToolParams pipelineParams = PdfToolParams.builder()
                .pipelineSteps("COMPRESS,ROTATE,WATERMARK,PAGE_NUMBERS")
                .compressionPercent(80)
                .degrees(90)
                .watermarkText("DRAGGED STAMP")
                .watermarkOpacity(0.55f)
                .watermarkFontSize(42)
                .watermarkXPercent(30f)
                .watermarkYPercent(70f)
                .watermarkAngle(-30f)
                .watermarkColor("#DC2626")
                .pageNumberPosition("TOP_CENTER")
                .pageNumberFormat("PAGE_X")
                .build();

        File finalOut = engine.executePipeline(List.of(pdf1), pipelineParams, tempDir.toFile());
        assertTrue(finalOut.exists());
        try (PDDocument outDoc = Loader.loadPDF(finalOut)) {
            assertEquals(1, outDoc.getNumberOfPages());
            assertEquals(90, outDoc.getPage(0).getRotation());
            String extracted = new PDFTextStripper().getText(outDoc);
            assertTrue(extracted.contains("DRAGGED STAMP"));
            assertTrue(extracted.contains("Page 1"));
        }
    }

    @Test
    void testAddWatermarkAdvancedWithPositionAndOptionalCrop(@TempDir Path tempDir) throws Exception {
        PdfProcessingEngine engine = new PdfProcessingEngine(null);
        File inputPdf = tempDir.resolve("wm_source.pdf").toFile();
        try (PDDocument doc = new PDDocument()) {
            doc.addPage(new PDPage(PDRectangle.A4));
            doc.save(inputPdf);
        }

        PdfToolParams params = PdfToolParams.builder()
                .watermarkText("KUWY INTERNAL")
                .watermarkOpacity(0.45f)
                .watermarkFontSize(42)
                .watermarkXPercent(35f)
                .watermarkYPercent(65f)
                .watermarkAngle(-30f)
                .watermarkColor("#DC2626")
                .cropEnabled(true)
                .cropMarginTop(40f)
                .cropMarginBottom(40f)
                .cropMarginLeft(50f)
                .cropMarginRight(50f)
                .build();

        File outPdf = tempDir.resolve("wm_cropped.pdf").toFile();
        engine.addWatermarkAdvanced(inputPdf, params, outPdf);
        assertTrue(outPdf.exists());

        try (PDDocument outDoc = Loader.loadPDF(outPdf)) {
            PDRectangle box = outDoc.getPage(0).getCropBox();
            assertEquals(Math.round(PDRectangle.A4.getWidth() - 100f), Math.round(box.getWidth()));
            assertEquals(Math.round(PDRectangle.A4.getHeight() - 80f), Math.round(box.getHeight()));
            String extracted = new PDFTextStripper().getText(outDoc);
            assertTrue(extracted.contains("KUWY INTERNAL"));
        }
    }

    @Test
    void testCompactOcrPayloadAndDocumentTypeRules() {
        assertTrue(DocumentService.isCompactDocumentType(DocumentType.AADHAR_CARD));
        assertTrue(DocumentService.isCompactDocumentType(DocumentType.PAN_CARD));
        assertTrue(DocumentService.isCompactDocumentType(DocumentType.PASSPORT));
        assertTrue(DocumentService.isCompactDocumentType(DocumentType.RC_COPY));
        assertFalse(DocumentService.isCompactDocumentType(DocumentType.INVOICE_BILL));
        assertFalse(DocumentService.isCompactDocumentType(DocumentType.OTHERS));

        OcrResultDto dto = new OcrResultDto();
        dto.setDocumentId(13L);
        dto.setDocumentType(DocumentType.AADHAR_CARD);
        dto.setFileName("aadhaar.png");
        dto.setStatus("COMPLETED");
        dto.setAverageConfidence(73.94);
        dto.setFullText("noisy full text");
        dto.setPages(List.of(new OcrPageDto()));

        ExtractedFieldsDto fields = new ExtractedFieldsDto();
        fields.setId("2341 2345 1234");
        fields.setName("RAHUL KUMAR");
        fields.setDob("15-08-1994");
        fields.setGender("Male");
        fields.setDocumentType(DocumentType.AADHAR_CARD);
        dto.setExtractedFields(fields);

        Map<String, Object> compact = DocumentService.toCompactOcrPayload(dto);
        assertEquals(13L, compact.get("documentId"));
        assertEquals("AADHAR_CARD", compact.get("documentType"));
        assertFalse(compact.containsKey("pages"));
        assertFalse(compact.containsKey("fullText"));
        assertFalse(compact.containsKey("warnings"));

        @SuppressWarnings("unchecked")
        Map<String, Object> data = (Map<String, Object>) compact.get("data");
        assertEquals("2341 2345 1234", data.get("id"));
        assertEquals("RAHUL KUMAR", data.get("name"));
        assertEquals("15-08-1994", data.get("dob"));
        assertFalse(data.containsKey("address"));
    }
}
