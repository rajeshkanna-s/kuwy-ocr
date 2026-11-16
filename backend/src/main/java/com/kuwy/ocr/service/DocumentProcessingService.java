package com.kuwy.ocr.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.extractor.DocumentExtractor;
import com.kuwy.ocr.extractor.DocumentFieldParser;
import com.kuwy.ocr.extractor.ExtractorFactory;
import com.kuwy.ocr.model.Document;
import com.kuwy.ocr.model.DocumentStatus;
import com.kuwy.ocr.model.OcrPage;
import com.kuwy.ocr.model.OcrResult;
import com.kuwy.ocr.repository.DocumentRepository;
import com.kuwy.ocr.repository.OcrPageRepository;
import com.kuwy.ocr.repository.OcrResultRepository;
import com.kuwy.ocr.security.SecuritySanitizer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.io.File;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

@Service
public class DocumentProcessingService {

    private static final Logger log = LoggerFactory.getLogger(DocumentProcessingService.class);

    private final DocumentRepository documentRepository;
    private final OcrResultRepository ocrResultRepository;
    private final OcrPageRepository ocrPageRepository;
    private final ExtractorFactory extractorFactory;
    private final DocumentFieldParser documentFieldParser;
    private final com.kuwy.ocr.validator.DocumentValidator documentValidator;
    private final DocumentStorageService storageService;
    private final AuditService auditService;
    private final OcrProperties ocrProperties;
    private final ObjectMapper objectMapper;
    private WebhookService webhookService;

    public DocumentProcessingService(DocumentRepository documentRepository,
                                     OcrResultRepository ocrResultRepository,
                                     OcrPageRepository ocrPageRepository,
                                     ExtractorFactory extractorFactory,
                                     DocumentFieldParser documentFieldParser,
                                     com.kuwy.ocr.validator.DocumentValidator documentValidator,
                                     DocumentStorageService storageService,
                                     AuditService auditService,
                                     OcrProperties ocrProperties,
                                     ObjectMapper objectMapper) {
        this.documentRepository = documentRepository;
        this.ocrResultRepository = ocrResultRepository;
        this.ocrPageRepository = ocrPageRepository;
        this.extractorFactory = extractorFactory;
        this.documentFieldParser = documentFieldParser;
        this.documentValidator = documentValidator;
        this.storageService = storageService;
        this.auditService = auditService;
        this.ocrProperties = ocrProperties;
        this.objectMapper = objectMapper;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setWebhookService(WebhookService webhookService) {
        this.webhookService = webhookService;
    }

    @Async("ocrTaskExecutor")
    public void processDocumentAsync(Long documentId, String source) {
        log.info("Starting async document processing for document ID: {}", documentId);

        Document doc = documentRepository.findById(documentId).orElse(null);
        if (doc == null) {
            log.error("Document ID {} not found for processing", documentId);
            return;
        }

        documentRepository.updateStatus(documentId, DocumentStatus.PROCESSING, null);
        auditService.logEvent(documentId, "OCR_PROCESSING_STARTED", source, "IN_PROGRESS",
                "Extraction started for " + doc.getOriginalFileName(), null);

        try {
            if (doc.getStoragePath() == null || !Paths.get(doc.getStoragePath()).toFile().exists()) {
                // Physical file was cleaned up previously; re-run field extraction & validation from stored OCR result
                OcrResult existing = ocrResultRepository.findByDocumentId(documentId).orElse(null);
                if (existing != null && existing.getResultJson() != null) {
                    OcrResultDto dto = objectMapper.readValue(existing.getResultJson(), OcrResultDto.class);
                    com.kuwy.ocr.dto.ExtractedFieldsDto extractedFields = documentFieldParser.parse(
                            dto.getFullText(), dto.getPages(), doc.getDocumentType()
                    );
                    dto.setExtractedFields(extractedFields);
                    dto.setDocumentType(extractedFields.getDocumentType());
                    if (extractedFields.getDocumentType() != null && extractedFields.getDocumentType() != doc.getDocumentType()) {
                        documentRepository.updateDocumentType(documentId, extractedFields.getDocumentType());
                        doc.setDocumentType(extractedFields.getDocumentType());
                    }
                    dto.setStatus(DocumentStatus.COMPLETED.name());

                    com.kuwy.ocr.validator.DocumentValidator.ValidationResult valResult =
                            documentValidator.validate(extractedFields, dto.getAverageConfidence());
                    dto.setRequiresReview(valResult.isRequiresReview());
                    dto.setWarnings(valResult.getWarnings());

                    String fieldsJson = objectMapper.writeValueAsString(extractedFields);
                    String resultJson = objectMapper.writeValueAsString(dto);
                    ocrResultRepository.updateExtractedFields(documentId, fieldsJson, resultJson);

                    documentRepository.incrementExtractionCount(documentId);
                    documentRepository.updateStatus(documentId, DocumentStatus.COMPLETED, null);
                    auditService.logEvent(documentId, "OCR_PROCESSING_COMPLETED", source, "SUCCESS",
                            "Re-parsed standardized fields from stored OCR blocks for " + doc.getOriginalFileName(), null);
                    return;
                }
                throw new IllegalStateException("Storage path is missing for document " + documentId);
            }

            Path filePath = Paths.get(doc.getStoragePath());
            File file = filePath.toFile();

            String ext = storageService.getFileExtension(doc.getOriginalFileName());
            DocumentExtractor extractor = extractorFactory.getExtractor(doc.getFileType(), ext);

            // Execute extraction
            OcrResultDto ocrResultDto = extractor.extract(file, doc.getFileType(), doc.getLanguage());
            ocrResultDto.setDocumentId(documentId);
            ocrResultDto.setFileName(doc.getOriginalFileName());
            ocrResultDto.setStatus(DocumentStatus.COMPLETED.name());

            // Extract standardized key fields (id, name, firstName, lastName, fatherName, dob, etc.)
            com.kuwy.ocr.dto.ExtractedFieldsDto extractedFields = documentFieldParser.parse(ocrResultDto.getFullText(), ocrResultDto.getPages(), doc.getDocumentType());
            ocrResultDto.setExtractedFields(extractedFields);
            ocrResultDto.setDocumentType(extractedFields.getDocumentType());
            if (extractedFields.getDocumentType() != null && extractedFields.getDocumentType() != doc.getDocumentType()) {
                documentRepository.updateDocumentType(documentId, extractedFields.getDocumentType());
                doc.setDocumentType(extractedFields.getDocumentType());
            }

            // Run validation rules & review checks
            com.kuwy.ocr.validator.DocumentValidator.ValidationResult valResult = documentValidator.validate(extractedFields, ocrResultDto.getAverageConfidence());
            ocrResultDto.setRequiresReview(valResult.isRequiresReview());
            ocrResultDto.setWarnings(valResult.getWarnings());

            // Save OCR result to DB
            OcrResult ocrResult = new OcrResult();
            ocrResult.setDocumentId(documentId);
            ocrResult.setFullText(ocrResultDto.getFullText());
            ocrResult.setTotalPages(ocrResultDto.getTotalPages());
            ocrResult.setAverageConfidence(ocrResultDto.getAverageConfidence());
            ocrResult.setRequiresReview(ocrResultDto.isRequiresReview());
            ocrResult.setWarningsJson(objectMapper.writeValueAsString(ocrResultDto.getWarnings()));
            ocrResult.setExtractedFieldsJson(objectMapper.writeValueAsString(extractedFields));
            ocrResult.setProcessingTimeMs(ocrResultDto.getProcessingTimeMs());
            ocrResult.setResultJson(objectMapper.writeValueAsString(ocrResultDto));

            OcrResult savedResult = ocrResultRepository.save(ocrResult);

            // Save page-by-page results
            List<OcrPage> pageEntities = new ArrayList<>();
            for (OcrPageDto pDto : ocrResultDto.getPages()) {
                OcrPage page = new OcrPage();
                page.setOcrResultId(savedResult.getId());
                page.setPageNumber(pDto.getPageNumber());
                page.setPageText(pDto.getText());
                page.setConfidence(pDto.getConfidence());
                page.setBlocksJson(objectMapper.writeValueAsString(pDto.getBlocks()));
                pageEntities.add(page);
            }
            ocrPageRepository.saveAll(pageEntities);

            // Increment extraction count and update status
            documentRepository.incrementExtractionCount(documentId);
            documentRepository.updateStatus(documentId, DocumentStatus.COMPLETED, null);
            doc.setStatus(DocumentStatus.COMPLETED);

            auditService.logEvent(documentId, "OCR_PROCESSING_COMPLETED", source, "SUCCESS",
                    "Extracted " + ocrResultDto.getTotalPages() + " page(s) in " + ocrResultDto.getProcessingDuration() + " (" + ocrResultDto.getProcessingTimeMs() + "ms). Avg confidence: " + ocrResultDto.getAverageConfidence() + "%", null);

            if (webhookService != null) {
                webhookService.notifyDocumentWebhook(doc, "document.ocr.completed", ocrResultDto, null);
            }

            log.info("Document ID {} processed successfully in {} ({})", documentId, ocrResultDto.getProcessingDuration(), ocrResultDto.getProcessingDurationDetailed());

            // If configured to delete raw documents after extraction
            if (ocrProperties.isDeleteFileAfterExtraction()) {
                storageService.deleteFile(filePath);
                documentRepository.updateStoragePath(documentId, null);
                log.info("Deleted raw file after extraction as per policy: {}", filePath);
            }
        } catch (Exception e) {
            log.error("Failed to process document ID {}: {}", documentId, e.getMessage(), e);
            String safeErr = SecuritySanitizer.sanitizeErrorMessage(e.getMessage(), "Document OCR processing failed.");
            documentRepository.updateStatus(documentId, DocumentStatus.FAILED, safeErr);
            doc.setStatus(DocumentStatus.FAILED);
            auditService.logEvent(documentId, "OCR_PROCESSING_FAILED", source, "FAILED",
                    "Processing error: " + safeErr, null);
            if (webhookService != null) {
                webhookService.notifyDocumentWebhook(doc, "document.ocr.failed", null, safeErr);
            }
        }
    }
}

