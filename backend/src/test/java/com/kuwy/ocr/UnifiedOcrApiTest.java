package com.kuwy.ocr;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.UnifiedOcrResponse;
import com.kuwy.ocr.extractor.DocumentFieldParser;
import com.kuwy.ocr.extractor.ExtractorFactory;
import com.kuwy.ocr.extractor.PdfExtractor;
import com.kuwy.ocr.model.Document;
import com.kuwy.ocr.model.DocumentStatus;
import com.kuwy.ocr.model.DocumentType;
import com.kuwy.ocr.model.OcrResult;
import com.kuwy.ocr.ocr.OcrEngine;
import com.kuwy.ocr.pdf.service.PdfFileValidationHelper;
import com.kuwy.ocr.repository.DocumentRepository;
import com.kuwy.ocr.repository.OcrPageRepository;
import com.kuwy.ocr.repository.OcrResultRepository;
import com.kuwy.ocr.service.AuditService;
import com.kuwy.ocr.service.DocumentProcessingService;
import com.kuwy.ocr.service.DocumentService;
import com.kuwy.ocr.service.DocumentStorageService;
import com.kuwy.ocr.validator.DocumentValidator;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class UnifiedOcrApiTest {

    private byte[] createPanSamplePdfBytes() throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD), 12);
                cs.newLineAtOffset(50, 720);
                cs.showText("INCOME TAX DEPARTMENT GOVT. OF INDIA");
                cs.newLineAtOffset(0, -20);
                cs.showText("Permanent Account Number Card ABCPD1234F");
                cs.newLineAtOffset(0, -20);
                cs.showText("Name RAJESH KUMAR Date of Birth 12/05/1990");
                cs.endText();
            }
            doc.save(baos);
            return baos.toByteArray();
        }
    }

    @Test
    void uploadDocumentAndDirectOcrReturnIdenticalUnifiedJsonFormat(@TempDir Path tempDir) throws Exception {
        OcrProperties props = new OcrProperties();
        props.setUploadDir(tempDir.toString());
        DocumentStorageService storageService = new DocumentStorageService(props);

        DocumentRepository docRepo = mock(DocumentRepository.class);
        OcrResultRepository resultRepo = mock(OcrResultRepository.class);
        OcrPageRepository pageRepo = mock(OcrPageRepository.class);
        AuditService auditService = mock(AuditService.class);

        AtomicReference<Document> savedDocRef = new AtomicReference<>();
        when(docRepo.save(any(Document.class))).thenAnswer(inv -> {
            Document d = inv.getArgument(0);
            d.setId(101L);
            savedDocRef.set(d);
            return d;
        });
        when(docRepo.findById(101L)).thenAnswer(inv -> Optional.ofNullable(savedDocRef.get()));
        when(resultRepo.save(any(OcrResult.class))).thenAnswer(inv -> {
            OcrResult r = inv.getArgument(0);
            r.setId(202L);
            return r;
        });

        OcrEngine mockOcrEngine = mock(OcrEngine.class);
        PdfExtractor pdfExtractor = new PdfExtractor(mockOcrEngine);
        ExtractorFactory extractorFactory = new ExtractorFactory(List.of(pdfExtractor));
        DocumentFieldParser fieldParser = new DocumentFieldParser();
        DocumentValidator validator = new DocumentValidator();
        ObjectMapper objectMapper = new ObjectMapper();
        objectMapper.findAndRegisterModules();

        DocumentProcessingService processingService = new DocumentProcessingService(
                docRepo, resultRepo, pageRepo, extractorFactory, fieldParser,
                validator, storageService, auditService, props, objectMapper
        );
        DocumentService documentService = new DocumentService(
                docRepo, resultRepo, pageRepo, storageService, processingService,
                fieldParser, validator, auditService, objectMapper
        );

        byte[] pdfBytes = createPanSamplePdfBytes();
        MockMultipartFile uploadFile = new MockMultipartFile("file", "pan_card.pdf", "application/pdf", pdfBytes);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute("AUTHENTICATED_USER_EMAIL", "tester@kuwy.in");

        // 1. Persisted /api/documents flow: synchronous completion, NO "QUEUED"
        UnifiedOcrResponse uploaded = documentService.uploadDocument(uploadFile, "AUTO", "eng", "API", request);
        assertTrue(uploaded.isSuccess());
        assertEquals(101L, uploaded.getId());
        assertEquals(101L, uploaded.getDocumentId());
        assertNotNull(uploaded.getUniqueId());
        assertDoesNotThrow(() -> UUID.fromString(uploaded.getUniqueId()));
        assertEquals(DocumentStatus.COMPLETED.name(), uploaded.getStatus());
        assertEquals(DocumentType.PAN_CARD, uploaded.getDocumentType());
        assertNotNull(uploaded.getExtractedFields());
        assertEquals("ABCPD1234F", uploaded.getExtractedFields().getId());
        assertTrue(uploaded.getExtractedText().contains("ABCPD1234F"));

        // 2. Stateless direct /api/v1/convert/direct/ocr flow: identical JSON fields & extracted details
        MockMultipartFile directFile = new MockMultipartFile("file", "pan_card.pdf", "application/pdf", pdfBytes);
        UnifiedOcrResponse direct = documentService.extractDirectStatelessOcr(
                List.of(directFile), PdfFileValidationHelper.ExpectedKind.PDF, "AUTO", "eng"
        );
        assertTrue(direct.isSuccess());
        assertNull(direct.getId());
        assertNull(direct.getDocumentId());
        assertNull(direct.getUniqueId());
        assertEquals(uploaded.getStatus(), direct.getStatus());
        assertEquals(uploaded.getDocumentType(), direct.getDocumentType());
        assertEquals(uploaded.getExtractedFields().getId(), direct.getExtractedFields().getId());
        assertEquals(uploaded.getExtractedText(), direct.getExtractedText());
    }

    @Test
    void everyUploadGeneratesDistinctUniqueIdAndLookupReturnsIdenticalUnifiedJson(@TempDir Path tempDir) throws Exception {
        OcrProperties props = new OcrProperties();
        props.setUploadDir(tempDir.toString());
        DocumentStorageService storageService = new DocumentStorageService(props);

        DocumentRepository docRepo = mock(DocumentRepository.class);
        OcrResultRepository resultRepo = mock(OcrResultRepository.class);
        OcrPageRepository pageRepo = mock(OcrPageRepository.class);
        AuditService auditService = mock(AuditService.class);

        Map<Long, Document> docsById = new HashMap<>();
        Map<String, Document> docsByUniqueId = new HashMap<>();
        Map<Long, OcrResult> resultsByDocId = new HashMap<>();
        AtomicLong seq = new AtomicLong(500L);

        when(docRepo.save(any(Document.class))).thenAnswer(inv -> {
            Document d = inv.getArgument(0);
            long id = seq.incrementAndGet();
            d.setId(id);
            docsById.put(id, d);
            docsByUniqueId.put(d.getUniqueId(), d);
            return d;
        });
        when(docRepo.findById(anyLong())).thenAnswer(inv -> Optional.ofNullable(docsById.get(inv.<Long>getArgument(0))));
        when(docRepo.findByUniqueIdForOwner(anyString(), eq("tester@kuwy.in"), eq(false)))
                .thenAnswer(inv -> Optional.ofNullable(docsByUniqueId.get(inv.<String>getArgument(0))));
        when(resultRepo.save(any(OcrResult.class))).thenAnswer(inv -> {
            OcrResult r = inv.getArgument(0);
            r.setId(r.getDocumentId() + 1000L);
            resultsByDocId.put(r.getDocumentId(), r);
            return r;
        });
        when(resultRepo.findByDocumentId(anyLong()))
                .thenAnswer(inv -> Optional.ofNullable(resultsByDocId.get(inv.<Long>getArgument(0))));

        OcrEngine mockOcrEngine = mock(OcrEngine.class);
        PdfExtractor pdfExtractor = new PdfExtractor(mockOcrEngine);
        ExtractorFactory extractorFactory = new ExtractorFactory(List.of(pdfExtractor));
        DocumentFieldParser fieldParser = new DocumentFieldParser();
        DocumentValidator validator = new DocumentValidator();
        ObjectMapper objectMapper = new ObjectMapper();
        objectMapper.findAndRegisterModules();

        DocumentProcessingService processingService = new DocumentProcessingService(
                docRepo, resultRepo, pageRepo, extractorFactory, fieldParser,
                validator, storageService, auditService, props, objectMapper
        );
        DocumentService documentService = new DocumentService(
                docRepo, resultRepo, pageRepo, storageService, processingService,
                fieldParser, validator, auditService, objectMapper
        );

        byte[] pdfBytes = createPanSamplePdfBytes();
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setAttribute("AUTHENTICATED_USER_EMAIL", "tester@kuwy.in");

        UnifiedOcrResponse first = documentService.uploadDocument(
                new MockMultipartFile("file", "pan_card.pdf", "application/pdf", pdfBytes), "AUTO", "eng", "API", request);
        UnifiedOcrResponse second = documentService.uploadDocument(
                new MockMultipartFile("file", "pan_card.pdf", "application/pdf", pdfBytes), "AUTO", "eng", "API", request);

        // Every POST /api/documents hit gets its own distinct uniqueId stored in documents & ocr_results
        assertNotNull(first.getUniqueId());
        assertNotNull(second.getUniqueId());
        assertNotEquals(first.getUniqueId(), second.getUniqueId());
        assertEquals(first.getUniqueId(), docsById.get(first.getDocumentId()).getUniqueId());
        assertEquals(first.getUniqueId(), resultsByDocId.get(first.getDocumentId()).getUniqueId());
        assertEquals(second.getUniqueId(), docsById.get(second.getDocumentId()).getUniqueId());
        assertEquals(second.getUniqueId(), resultsByDocId.get(second.getDocumentId()).getUniqueId());

        // GET /api/documents/unique/{uniqueId} returns identical unified JSON structure & values
        UnifiedOcrResponse fetchedFirst = documentService.getUnifiedOcrResultByUniqueId(first.getUniqueId(), "API", request);
        assertEquals(objectMapper.writeValueAsString(first), objectMapper.writeValueAsString(fetchedFirst));
        assertEquals(first.getUniqueId(), fetchedFirst.getUniqueId());
        assertEquals(first.getExtractedFields().getId(), fetchedFirst.getExtractedFields().getId());
        assertEquals(first.getExtractedText(), fetchedFirst.getExtractedText());
    }
}
