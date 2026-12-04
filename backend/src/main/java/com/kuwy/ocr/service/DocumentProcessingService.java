package com.kuwy.ocr.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.exception.OcrProcessingException;
import com.kuwy.ocr.extractor.DocumentExtractor;
import com.kuwy.ocr.extractor.DocumentFieldParser;
import com.kuwy.ocr.extractor.ExtractorFactory;
import com.kuwy.ocr.model.Document;
import com.kuwy.ocr.model.DocumentStatus;
import com.kuwy.ocr.model.DocumentType;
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
        try {
            processDocumentSync(documentId, source);
        } catch (OcrProcessingException ignored) {
            // Failure already persisted and audited inside processDocumentSync
        }
    }

    /**
     * Executes OCR extraction, field parsing, and validation synchronously, persisting results to MySQL.
     */
    public OcrResultDto processDocumentSync(Long documentId, String source) {
        log.info("Starting synchronous document processing for document ID: {}", documentId);

        Document doc = documentRepository.findById(documentId).orElse(null);
        if (doc == null) {
            log.error("Document ID {} not found for processing", documentId);
            return null;
        }

        documentRepository.updateStatus(documentId, DocumentStatus.PROCESSING, null);
        auditService.logEvent(documentId, "OCR_PROCESSING_STARTED", source, "IN_PROGRESS",
                "Extraction started for " + doc.getOriginalFileName(), null);

        try {
            if (doc.getStoragePath() == null || !Paths.get(doc.getStoragePath()).toFile().exists()) {
                OcrResult existing = ocrResultRepository.findByDocumentId(documentId).orElse(null);
                if (existing != null && existing.getResultJson() != null) {
                    OcrResultDto dto = objectMapper.readValue(existing.getResultJson(), OcrResultDto.class);
                    dto.setDocumentId(documentId);
                    dto.setUniqueId(doc.getUniqueId());
                    enrichAndValidate(dto, doc.getDocumentType());
                    if (dto.getDocumentType() != null && dto.getDocumentType() != doc.getDocumentType()) {
                        documentRepository.updateDocumentType(documentId, dto.getDocumentType());
                        doc.setDocumentType(dto.getDocumentType());
                    }
                    dto.setStatus(DocumentStatus.COMPLETED.name());

                    String fieldsJson = objectMapper.writeValueAsString(dto.getExtractedFields());
                    String resultJson = objectMapper.writeValueAsString(dto);
                    ocrResultRepository.updateExtractedFields(documentId, fieldsJson, resultJson);

                    documentRepository.incrementExtractionCount(documentId);
                    documentRepository.updateStatus(documentId, DocumentStatus.COMPLETED, null);
                    auditService.logEvent(documentId, "OCR_PROCESSING_COMPLETED", source, "SUCCESS",
                            "Re-parsed standardized fields from stored OCR blocks for " + doc.getOriginalFileName(), null);
                    return dto;
                }
                throw new IllegalStateException("Storage path is missing for document " + documentId);
            }

            Path filePath = Paths.get(doc.getStoragePath());
            File file = filePath.toFile();
            OcrResultDto ocrResultDto = extractAndParseStateless(
                    List.of(file),
                    List.of(doc.getOriginalFileName()),
                    List.of(doc.getFileType()),
                    doc.getLanguage(),
                    doc.getDocumentType()
            );
            ocrResultDto.setDocumentId(documentId);
            ocrResultDto.setUniqueId(doc.getUniqueId());
            ocrResultDto.setCreatedAt(doc.getCreatedAt());

            if (ocrResultDto.getDocumentType() != null && ocrResultDto.getDocumentType() != doc.getDocumentType()) {
                documentRepository.updateDocumentType(documentId, ocrResultDto.getDocumentType());
                doc.setDocumentType(ocrResultDto.getDocumentType());
            }

            // Save OCR result to DB
            OcrResult ocrResult = new OcrResult();
            ocrResult.setDocumentId(documentId);
            ocrResult.setUniqueId(doc.getUniqueId());
            ocrResult.setFullText(ocrResultDto.getFullText());
            ocrResult.setTotalPages(ocrResultDto.getTotalPages());
            ocrResult.setAverageConfidence(ocrResultDto.getAverageConfidence());
            ocrResult.setRequiresReview(ocrResultDto.isRequiresReview());
            ocrResult.setWarningsJson(objectMapper.writeValueAsString(ocrResultDto.getWarnings()));
            ocrResult.setExtractedFieldsJson(objectMapper.writeValueAsString(ocrResultDto.getExtractedFields()));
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
            return ocrResultDto;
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
            throw new OcrProcessingException(safeErr, e);
        }
    }

    /**
     * Executes OCR extraction, field parsing, and validation across one or more files without database persistence.
     */
    public OcrResultDto extractAndParseStateless(
            List<File> files,
            List<String> originalFileNames,
            List<String> mimeTypes,
            String language,
            DocumentType requestedType) {
        if (files == null || files.isEmpty()) {
            throw new IllegalArgumentException("At least one file is required for OCR extraction.");
        }
        String safeLang = (language != null && !language.isBlank()) ? language.trim() : "eng";
        DocumentType docType = requestedType != null ? requestedType : DocumentType.AUTO;
        long startTime = System.currentTimeMillis();

        List<OcrPageDto> allPages = new ArrayList<>();
        StringBuilder combinedText = new StringBuilder();
        double confidenceSum = 0.0;
        int pageCounter = 1;

        for (int i = 0; i < files.size(); i++) {
            File file = files.get(i);
            String name = (originalFileNames != null && i < originalFileNames.size()) ? originalFileNames.get(i) : file.getName();
            String mime = (mimeTypes != null && i < mimeTypes.size()) ? mimeTypes.get(i) : "application/octet-stream";
            String ext = storageService.getFileExtension(name);
            DocumentExtractor extractor = extractorFactory.getExtractor(mime, ext);

            OcrResultDto part = extractor.extract(file, mime, safeLang);
            if (part.getFullText() != null && !part.getFullText().isBlank()) {
                if (!combinedText.isEmpty()) {
                    combinedText.append("\n\n");
                }
                combinedText.append(part.getFullText().trim());
            }
            confidenceSum += part.getAverageConfidence();
            if (part.getPages() != null) {
                for (OcrPageDto p : part.getPages()) {
                    p.setPageNumber(pageCounter++);
                    allPages.add(p);
                }
            }
        }

        double avgConf = Math.round((confidenceSum / files.size()) * 100.0) / 100.0;
        long elapsed = Math.max(1L, System.currentTimeMillis() - startTime);

        OcrResultDto result = new OcrResultDto();
        result.setFileName(originalFileNames != null && !originalFileNames.isEmpty() ? originalFileNames.get(0) : files.get(0).getName());
        result.setFileType(mimeTypes != null && !mimeTypes.isEmpty() ? mimeTypes.get(0) : "application/octet-stream");
        result.setLanguage(safeLang);
        result.setStatus(DocumentStatus.COMPLETED.name());
        result.setFullText(combinedText.toString().trim());
        result.setPages(allPages);
        result.setTotalPages(Math.max(allPages.size(), files.size()));
        result.setAverageConfidence(avgConf);
        result.setProcessingTimeMs(elapsed);
        result.setCreatedAt(java.time.LocalDateTime.now());

        enrichAndValidate(result, docType);
        return result;
    }

    private void enrichAndValidate(OcrResultDto dto, DocumentType requestedType) {
        com.kuwy.ocr.dto.ExtractedFieldsDto extractedFields =
                documentFieldParser.parse(dto.getFullText(), dto.getPages(), requestedType);
        dto.setExtractedFields(extractedFields);
        dto.setDocumentType(extractedFields.getDocumentType() != null ? extractedFields.getDocumentType() : requestedType);

        com.kuwy.ocr.validator.DocumentValidator.ValidationResult valResult =
                documentValidator.validate(extractedFields, dto.getAverageConfidence());
        dto.setRequiresReview(valResult.isRequiresReview());
        dto.setWarnings(valResult.getWarnings());
    }
}

