package com.kuwy.ocr;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.extractor.DocumentFieldParser;
import com.kuwy.ocr.extractor.ExtractorFactory;
import com.kuwy.ocr.model.Document;
import com.kuwy.ocr.model.DocumentStatus;
import com.kuwy.ocr.model.DocumentType;
import com.kuwy.ocr.repository.DocumentRepository;
import com.kuwy.ocr.repository.OcrPageRepository;
import com.kuwy.ocr.repository.OcrResultRepository;
import com.kuwy.ocr.service.AuditService;
import com.kuwy.ocr.service.DocumentProcessingService;
import com.kuwy.ocr.service.DocumentStorageService;
import com.kuwy.ocr.validator.DocumentValidator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

public class DocumentProcessingFailureTest {

    private DocumentRepository documentRepository;
    private OcrResultRepository ocrResultRepository;
    private OcrPageRepository ocrPageRepository;
    private ExtractorFactory extractorFactory;
    private DocumentFieldParser documentFieldParser;
    private DocumentValidator documentValidator;
    private DocumentStorageService storageService;
    private AuditService auditService;
    private OcrProperties ocrProperties;
    private ObjectMapper objectMapper;

    private DocumentProcessingService processingService;

    @BeforeEach
    void setUp() {
        documentRepository = mock(DocumentRepository.class);
        ocrResultRepository = mock(OcrResultRepository.class);
        ocrPageRepository = mock(OcrPageRepository.class);
        extractorFactory = mock(ExtractorFactory.class);
        documentFieldParser = mock(DocumentFieldParser.class);
        documentValidator = mock(DocumentValidator.class);
        storageService = mock(DocumentStorageService.class);
        auditService = mock(AuditService.class);
        ocrProperties = new OcrProperties();
        objectMapper = new ObjectMapper();

        processingService = new DocumentProcessingService(
                documentRepository,
                ocrResultRepository,
                ocrPageRepository,
                extractorFactory,
                documentFieldParser,
                documentValidator,
                storageService,
                auditService,
                ocrProperties,
                objectMapper
        );
    }

    @Test
    void testMissingPhysicalFileTriggersFailedStatus() {
        Long docId = 999L;
        Document doc = new Document();
        doc.setId(docId);
        doc.setOriginalFileName("missing_file.pdf");
        doc.setStoragePath("non_existent_path_to_file.pdf");
        doc.setFileType("application/pdf");
        doc.setDocumentType(DocumentType.OTHERS);

        when(documentRepository.findById(docId)).thenReturn(Optional.of(doc));

        // Execute processing
        processingService.processDocumentAsync(docId, "UNIT_TEST");

        // Verify status updated to FAILED with error message
        verify(documentRepository).updateStatus(eq(docId), eq(DocumentStatus.FAILED), anyString());

        // Verify audit log recorded the failure
        verify(auditService).logEvent(eq(docId), eq("OCR_PROCESSING_FAILED"), eq("UNIT_TEST"), eq("FAILED"), anyString(), isNull());
    }
}
