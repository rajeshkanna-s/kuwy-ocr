package com.kuwy.ocr.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.dto.DocumentResponse;
import com.kuwy.ocr.dto.DocumentStatusResponse;
import com.kuwy.ocr.dto.DocumentUploadResponse;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.TextBlockDto;
import com.kuwy.ocr.exception.ResourceNotFoundException;
import com.kuwy.ocr.model.Document;
import com.kuwy.ocr.model.DocumentStatus;
import com.kuwy.ocr.model.DocumentType;
import com.kuwy.ocr.model.OcrPage;
import com.kuwy.ocr.model.OcrResult;
import com.kuwy.ocr.repository.DocumentRepository;
import com.kuwy.ocr.repository.OcrPageRepository;
import com.kuwy.ocr.repository.OcrResultRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final DocumentRepository documentRepository;
    private final OcrResultRepository ocrResultRepository;
    private final OcrPageRepository ocrPageRepository;
    private final DocumentStorageService storageService;
    private final DocumentProcessingService processingService;
    private final com.kuwy.ocr.extractor.DocumentFieldParser documentFieldParser;
    private final com.kuwy.ocr.validator.DocumentValidator documentValidator;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;

    public DocumentService(DocumentRepository documentRepository,
                           OcrResultRepository ocrResultRepository,
                           OcrPageRepository ocrPageRepository,
                           DocumentStorageService storageService,
                           DocumentProcessingService processingService,
                           com.kuwy.ocr.extractor.DocumentFieldParser documentFieldParser,
                           com.kuwy.ocr.validator.DocumentValidator documentValidator,
                           AuditService auditService,
                           ObjectMapper objectMapper) {
        this.documentRepository = documentRepository;
        this.ocrResultRepository = ocrResultRepository;
        this.ocrPageRepository = ocrPageRepository;
        this.storageService = storageService;
        this.processingService = processingService;
        this.documentFieldParser = documentFieldParser;
        this.documentValidator = documentValidator;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    public DocumentUploadResponse uploadDocument(MultipartFile file, String documentTypeStr, String language, String source, HttpServletRequest request) {
        // Store file safely
        Path storedPath = storageService.store(file);
        String mimeType = storageService.detectMimeType(storedPath);

        DocumentType docType = com.kuwy.ocr.model.DocumentType.fromString(documentTypeStr);

        Document doc = new Document();
        doc.setOriginalFileName(file.getOriginalFilename());
        doc.setStoredFileName(storedPath.getFileName().toString());
        doc.setFileType(mimeType);
        doc.setDocumentType(docType);
        doc.setFileSize(file.getSize());
        doc.setStoragePath(storedPath.toString());
        doc.setStatus(DocumentStatus.QUEUED);
        doc.setLanguage(language != null && !language.isBlank() ? language : "eng");
        doc.setOwnerEmail(authenticatedEmail(request));
        doc.setCreatedAt(LocalDateTime.now());
        doc.setUpdatedAt(LocalDateTime.now());

        Document savedDoc = documentRepository.save(doc);

        auditService.logEvent(savedDoc.getId(), "DOCUMENT_UPLOADED", source, "SUCCESS",
                "Uploaded file: " + file.getOriginalFilename() + " (" + file.getSize() + " bytes) as " + docType.getDisplayName(), request);

        // Trigger asynchronous processing
        processingService.processDocumentAsync(savedDoc.getId(), source);

        return new DocumentUploadResponse(
                savedDoc.getId(),
                savedDoc.getOriginalFileName(),
                savedDoc.getFileType(),
                savedDoc.getDocumentType(),
                savedDoc.getFileSize(),
                savedDoc.getStatus().name(),
                "Document uploaded and queued for processing",
                savedDoc.getCreatedAt()
        );
    }

    public List<DocumentResponse> listDocuments(String query, String documentType, String status, String source, HttpServletRequest request) {
        log.debug("Listing documents: query='{}', type='{}', status='{}', source='{}'", query, documentType, status, source);
        Map<Long, Long> times = ocrResultRepository.findAllProcessingTimes();
        return documentRepository.searchForOwner(query, documentType, status, authenticatedEmail(request), isAdmin(request)).stream()
                .map(d -> {
                    DocumentResponse res = mapToDocumentResponse(d);
                    Long time = times.get(d.getId());
                    if (time != null && time > 0) {
                        res.setProcessingTimeMs(time);
                        res.setProcessingDuration(com.kuwy.ocr.dto.OcrResultDto.formatDuration(time));
                    }
                    return res;
                })
                .collect(Collectors.toList());
    }

    public OcrResultDto updateExtractedFields(Long id, com.kuwy.ocr.dto.ExtractedFieldsDto fields, String source, HttpServletRequest request) {
        Document doc = documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));

        OcrResult result = ocrResultRepository.findByDocumentId(id)
                .orElseThrow(() -> new ResourceNotFoundException("OCR result not yet available for document ID: " + id));

        try {
            OcrResultDto dto = getOcrResult(id, source, request);
            dto.setExtractedFields(fields);
            dto.setRequiresReview(false);
            if (fields.getDocumentType() != null) {
                dto.setDocumentType(fields.getDocumentType());
            }

            String fieldsJson = objectMapper.writeValueAsString(fields);
            String resultJson = objectMapper.writeValueAsString(dto);

            ocrResultRepository.updateExtractedFields(id, fieldsJson, resultJson);

            auditService.logEvent(id, "FIELD_CORRECTIONS_SAVED", source, "SUCCESS",
                    "User manually reviewed and updated standardized extracted fields", request);

            return dto;
        } catch (Exception e) {
            throw new RuntimeException("Failed to update extracted fields: " + e.getMessage(), e);
        }
    }

    public DocumentResponse getDocument(Long id, String source, HttpServletRequest request) {
        Document doc = documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));

        if (!"FRONTEND".equalsIgnoreCase(source)) {
            auditService.logEvent(id, "GET_DOCUMENT_DETAILS", source, "SUCCESS", "Retrieved metadata via API", request);
        }
        DocumentResponse res = mapToDocumentResponse(doc);
        ocrResultRepository.findByDocumentId(id).ifPresent(r -> {
            if (r.getProcessingTimeMs() != null && r.getProcessingTimeMs() > 0) {
                res.setProcessingTimeMs(r.getProcessingTimeMs());
                res.setProcessingDuration(com.kuwy.ocr.dto.OcrResultDto.formatDuration(r.getProcessingTimeMs()));
            }
        });
        return res;
    }

    public DocumentStatusResponse getDocumentStatus(Long id, String source, HttpServletRequest request) {
        Document doc = documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));

        int progress = switch (doc.getStatus()) {
            case UPLOADED -> 20;
            case QUEUED -> 40;
            case PROCESSING -> 70;
            case COMPLETED -> 100;
            case FAILED -> 0;
        };

        return new DocumentStatusResponse(
                doc.getId(),
                doc.getOriginalFileName(),
                doc.getStatus().name(),
                progress,
                doc.getErrorMessage(),
                doc.getExtractionCount(),
                doc.getUpdatedAt()
        );
    }

    public OcrResultDto getOcrResult(Long id, String source, HttpServletRequest request) {
        Document doc = documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));

        OcrResult result = ocrResultRepository.findByDocumentId(id)
                .orElseThrow(() -> new ResourceNotFoundException("OCR result not yet available for document ID: " + id));

        if (!"FRONTEND".equalsIgnoreCase(source)) {
            auditService.logEvent(id, "GET_OCR_RESULT", source, "SUCCESS", "Retrieved OCR result JSON via API", request);
        }

        try {
            if (result.getResultJson() != null && !result.getResultJson().isBlank()) {
                OcrResultDto dto = objectMapper.readValue(result.getResultJson(), OcrResultDto.class);
                return enrichExtractedFieldsIfMissing(id, doc, dto);
            }
        } catch (Exception e) {
            log.warn("Failed to parse cached OCR result JSON for document #{}, reconstructing from database: {}", id, e.getMessage());
        }

        // Fallback assembly if resultJson wasn't parsed directly
        OcrResultDto dto = new OcrResultDto();
        dto.setDocumentId(id);
        dto.setFileName(doc.getOriginalFileName());
        dto.setFileType(doc.getFileType());
        dto.setDocumentType(doc.getDocumentType());
        dto.setStatus(doc.getStatus().name());
        dto.setLanguage(doc.getLanguage());
        dto.setTotalPages(result.getTotalPages());
        dto.setFullText(result.getFullText());
        dto.setAverageConfidence(result.getAverageConfidence() != null ? result.getAverageConfidence() : 0.0);
        dto.setRequiresReview(result.getRequiresReview());
        dto.setProcessingTimeMs(result.getProcessingTimeMs());
        dto.setCreatedAt(result.getCreatedAt());

        if (result.getExtractedFieldsJson() != null) {
            try {
                dto.setExtractedFields(objectMapper.readValue(result.getExtractedFieldsJson(), com.kuwy.ocr.dto.ExtractedFieldsDto.class));
            } catch (Exception e) {
                log.warn("Failed to parse extractedFieldsJson for document #{}: {}", id, e.getMessage());
            }
        }

        List<OcrPage> pages = ocrPageRepository.findByOcrResultId(result.getId());
        List<OcrPageDto> pageDtos = new ArrayList<>();
        for (OcrPage p : pages) {
            OcrPageDto pDto = new OcrPageDto();
            pDto.setPageNumber(p.getPageNumber());
            pDto.setText(p.getPageText());
            pDto.setConfidence(p.getConfidence() != null ? p.getConfidence() : 0.0);
            try {
                if (p.getBlocksJson() != null) {
                    pDto.setBlocks(objectMapper.readValue(p.getBlocksJson(), new TypeReference<List<TextBlockDto>>() {}));
                }
            } catch (Exception e) {
                log.warn("Failed to parse word blocks JSON for document #{} page {}: {}", id, p.getPageNumber(), e.getMessage());
            }
            pageDtos.add(pDto);
        }
        dto.setPages(pageDtos);

        return enrichExtractedFieldsIfMissing(id, doc, dto);
    }

    private OcrResultDto enrichExtractedFieldsIfMissing(Long id, Document doc, OcrResultDto dto) {
        try {
            com.kuwy.ocr.dto.ExtractedFieldsDto current = dto.getExtractedFields();
            com.kuwy.ocr.dto.ExtractedFieldsDto reParsed = documentFieldParser.parse(
                    dto.getFullText(),
                    dto.getPages(),
                    doc.getDocumentType()
            );

            boolean updated = false;
            if (current == null) {
                current = reParsed;
                updated = true;
            } else {
                if ((current.getId() == null || current.getId().isBlank()) && reParsed.getId() != null) {
                    current.setId(reParsed.getId());
                    updated = true;
                }
                if ((current.getName() == null || current.getName().isBlank()) && reParsed.getName() != null) {
                    current.setName(reParsed.getName());
                    current.setFirstName(reParsed.getFirstName());
                    current.setLastName(reParsed.getLastName());
                    updated = true;
                }
                if ((current.getFatherName() == null || current.getFatherName().isBlank()) && reParsed.getFatherName() != null) {
                    current.setFatherName(reParsed.getFatherName());
                    updated = true;
                }
                if ((current.getDob() == null || current.getDob().isBlank()) && reParsed.getDob() != null) {
                    current.setDob(reParsed.getDob());
                    updated = true;
                }
                if ((current.getGender() == null || current.getGender().isBlank()) && reParsed.getGender() != null) {
                    current.setGender(reParsed.getGender());
                    updated = true;
                }
                if ((current.getAddress() == null || current.getAddress().isBlank()) && reParsed.getAddress() != null) {
                    current.setAddress(reParsed.getAddress());
                    updated = true;
                }
                if ((current.getIssueDate() == null || current.getIssueDate().isBlank()) && reParsed.getIssueDate() != null) {
                    current.setIssueDate(reParsed.getIssueDate());
                    updated = true;
                }
                if ((current.getExpiryDate() == null || current.getExpiryDate().isBlank()) && reParsed.getExpiryDate() != null) {
                    current.setExpiryDate(reParsed.getExpiryDate());
                    updated = true;
                }
            }

            if (updated) {
                dto.setExtractedFields(current);
                com.kuwy.ocr.validator.DocumentValidator.ValidationResult valResult =
                        documentValidator.validate(current, dto.getAverageConfidence());
                dto.setRequiresReview(valResult.isRequiresReview());
                dto.setWarnings(valResult.getWarnings());

                String fieldsJson = objectMapper.writeValueAsString(current);
                String resultJson = objectMapper.writeValueAsString(dto);
                ocrResultRepository.updateExtractedFields(id, fieldsJson, resultJson);
            }
        } catch (Exception e) {
            log.warn("Could not enrich extracted fields for document #{}: {}", id, e.getMessage());
        }
        return dto;
    }

    public String getExtractedText(Long id, String source, HttpServletRequest request) {
        documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));
        OcrResult result = ocrResultRepository.findByDocumentId(id)
                .orElseThrow(() -> new ResourceNotFoundException("OCR result not yet available for document ID: " + id));

        if (!"FRONTEND".equalsIgnoreCase(source)) {
            auditService.logEvent(id, "GET_EXTRACTED_TEXT", source, "SUCCESS", "Retrieved plain text via API", request);
        }
        return result.getFullText() != null ? result.getFullText() : "";
    }

    @Transactional
    public void deleteDocument(Long id, String source, HttpServletRequest request) {
        Document doc = documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));

        if (doc.getStoragePath() != null) {
            storageService.deleteFile(Paths.get(doc.getStoragePath()));
        }

        // Log audit event before deletion with null document ID to prevent foreign key violation on deleted entity
        auditService.logEvent(null, "DELETE_DOCUMENT", source, "SUCCESS", "Deleted document #" + id + ": " + doc.getOriginalFileName(), request);
        if (!documentRepository.deleteByIdForOwner(id, authenticatedEmail(request), isAdmin(request))) {
            throw new ResourceNotFoundException("Document not found with ID: " + id);
        }
    }

    public void retryProcessing(Long id, String source, HttpServletRequest request) {
        Document doc = documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));

        documentRepository.updateStatus(id, DocumentStatus.QUEUED, null);
        auditService.logEvent(id, "RETRY_PROCESSING", source, "SUCCESS", "Retrying OCR processing", request);
        processingService.processDocumentAsync(id, source);
    }

    private DocumentResponse mapToDocumentResponse(Document d) {
        DocumentResponse res = new DocumentResponse();
        res.setId(d.getId());
        res.setOriginalFileName(d.getOriginalFileName());
        res.setFileType(d.getFileType());
        res.setDocumentType(d.getDocumentType());
        res.setFileSize(d.getFileSize());
        res.setStatus(d.getStatus().name());
        res.setLanguage(d.getLanguage());
        res.setErrorMessage(d.getErrorMessage());
        res.setExtractionCount(d.getExtractionCount());
        res.setApiAccessCount(d.getApiAccessCount());
        res.setFrontendAccessCount(d.getFrontendAccessCount());
        res.setCreatedAt(d.getCreatedAt());
        res.setUpdatedAt(d.getUpdatedAt());
        return res;
    }

    private String authenticatedEmail(HttpServletRequest request) {
        Object email = request.getAttribute("AUTHENTICATED_USER_EMAIL");
        if (email == null || email.toString().isBlank()) {
            throw new IllegalStateException("Authenticated user is required");
        }
        return email.toString();
    }

    private boolean isAdmin(HttpServletRequest request) {
        return "ROLE_ADMIN".equals(request.getAttribute("AUTHENTICATED_USER_ROLE"));
    }
}

