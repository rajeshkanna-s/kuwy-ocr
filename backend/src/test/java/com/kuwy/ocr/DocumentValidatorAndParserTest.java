package com.kuwy.ocr;

import com.kuwy.ocr.dto.ExtractedFieldsDto;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.extractor.DocumentFieldParser;
import com.kuwy.ocr.model.DocumentType;
import com.kuwy.ocr.validator.DocumentValidator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

public class DocumentValidatorAndParserTest {

    private DocumentFieldParser parser;
    private DocumentValidator validator;

    @BeforeEach
    void setUp() {
        parser = new DocumentFieldParser();
        validator = new DocumentValidator();
    }

    @Test
    void testAadhaarCardParsingWithEnglishAndTamil() {
        String ocrText = """
                Government of India
                சுகுமார் கருப்பையா
                Sukumar Karuppiah
                பிறந்த நாள்/DOB: 01/05/1978
                ஆண்/ MALE
                6870 0624 0742
                VID: 9181 8038 5562 3212
                எனது ஆதார், எனது அடையாளம்
                """;

        List<OcrPageDto> pages = new ArrayList<>();
        OcrPageDto p = new OcrPageDto();
        p.setPageNumber(1);
        p.setText(ocrText);
        pages.add(p);

        ExtractedFieldsDto fields = parser.parse(ocrText, pages, DocumentType.AADHAR_CARD);

        assertNotNull(fields);
        assertEquals("6870 0624 0742", fields.getId());
        assertEquals("Sukumar Karuppiah", fields.getName());
        assertEquals("Sukumar", fields.getFirstName());
        assertEquals("Karuppiah", fields.getLastName());
        assertEquals("01/05/1978", fields.getDob());
        assertEquals("Male", fields.getGender());
        assertNotNull(fields.getExtraFields().get("virtualId"));

        DocumentValidator.ValidationResult valResult = validator.validate(fields, 85.0);
        // Address warning is expected for front-side Aadhaar card scans, but all primary identity fields must pass
        assertTrue(valResult.getWarnings().stream().anyMatch(w -> w.contains("Address")));
        assertFalse(valResult.getWarnings().stream().anyMatch(w -> w.contains("Cardholder name")));
        assertFalse(valResult.getWarnings().stream().anyMatch(w -> w.contains("Date of Birth")));
        assertFalse(valResult.getWarnings().stream().anyMatch(w -> w.contains("Aadhar number")));
    }

    @Test
    void testPanCardParsing() {
        String ocrText = """
                INCOME TAX DEPARTMENT
                GOVT OF INDIA
                ABCPK1234F
                RAJESH KANNAN
                SANKARAN
                15/08/1990
                Permanent Account Number Card
                """;

        List<OcrPageDto> pages = new ArrayList<>();
        OcrPageDto p = new OcrPageDto();
        p.setPageNumber(1);
        p.setText(ocrText);
        pages.add(p);

        ExtractedFieldsDto fields = parser.parse(ocrText, pages, DocumentType.PAN_CARD);

        assertNotNull(fields);
        assertEquals("ABCPK1234F", fields.getId());
        assertEquals("RAJESH KANNAN", fields.getName());
        assertEquals("15/08/1990", fields.getDob());

        DocumentValidator.ValidationResult valResult = validator.validate(fields, 92.0);
        assertFalse(valResult.isRequiresReview());
    }

    @Test
    void testMissingFieldGeneratesReviewWarning() {
        ExtractedFieldsDto fields = new ExtractedFieldsDto();
        fields.setDocumentType(DocumentType.AADHAR_CARD);
        // id missing, name missing

        DocumentValidator.ValidationResult valResult = validator.validate(fields, 55.0);
        assertTrue(valResult.isRequiresReview());
        assertTrue(valResult.getWarnings().stream().anyMatch(w -> w.contains("ID") || w.contains("confidence")));
    }
}
