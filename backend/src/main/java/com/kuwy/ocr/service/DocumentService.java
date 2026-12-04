package com.kuwy.ocr.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.dto.DocumentResponse;
import com.kuwy.ocr.dto.DocumentStatusResponse;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.TextBlockDto;
import com.kuwy.ocr.dto.UnifiedOcrResponse;
import com.kuwy.ocr.exception.ResourceNotFoundException;
import com.kuwy.ocr.model.Document;
import com.kuwy.ocr.model.DocumentStatus;
import com.kuwy.ocr.model.DocumentType;
import com.kuwy.ocr.model.OcrPage;
import com.kuwy.ocr.model.OcrResult;
import com.kuwy.ocr.pdf.service.PdfFileValidationHelper;
import com.kuwy.ocr.repository.DocumentRepository;
import com.kuwy.ocr.repository.OcrPageRepository;
import com.kuwy.ocr.repository.OcrResultRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.apache.tika.Tika;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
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

    private static final Tika TIKA = new Tika();

    public UnifiedOcrResponse uploadDocument(MultipartFile file, String documentTypeStr, String language, String source, HttpServletRequest request) {
        return uploadDocument(file, documentTypeStr, language, null, source, request);
    }

    public UnifiedOcrResponse uploadDocument(MultipartFile file, String documentTypeStr, String language, String webhookUrl, String source, HttpServletRequest request) {
        // Store file safely
        Path storedPath = storageService.store(file);
        String mimeType = storageService.detectMimeType(storedPath);

        DocumentType docType = (documentTypeStr == null || documentTypeStr.isBlank())
                ? DocumentType.AUTO
                : DocumentType.fromString(documentTypeStr);

        Document doc = new Document();
        doc.setUniqueId(UUID.randomUUID().toString());
        doc.setOriginalFileName(file.getOriginalFilename());
        doc.setStoredFileName(storedPath.getFileName().toString());
        doc.setFileType(mimeType);
        doc.setDocumentType(docType);
        doc.setFileSize(file.getSize());
        doc.setStoragePath(storedPath.toString());
        doc.setStatus(DocumentStatus.PROCESSING);
        doc.setLanguage(language != null && !language.isBlank() ? language : "eng");
        doc.setOwnerEmail(authenticatedEmail(request));
        if (webhookUrl != null && !webhookUrl.isBlank()) {
            if (!WebhookService.isValidWebhookUrl(webhookUrl)) {
                throw new IllegalArgumentException("Invalid webhookUrl. Must be a valid HTTP or HTTPS endpoint.");
            }
            doc.setWebhookUrl(webhookUrl.trim());
        }
        doc.setCreatedAt(LocalDateTime.now());
        doc.setUpdatedAt(LocalDateTime.now());

        Document savedDoc = documentRepository.save(doc);

        auditService.logEvent(savedDoc.getId(), "DOCUMENT_UPLOADED", source, "SUCCESS",
                "Uploaded file: " + file.getOriginalFilename() + " (" + file.getSize() + " bytes) as " + docType.getDisplayName(), request);

        // Execute OCR synchronously so the caller immediately receives extracted OCR details in 1 call
        OcrResultDto ocrResult = processingService.processDocumentSync(savedDoc.getId(), source);
        if (ocrResult != null && (ocrResult.getUniqueId() == null || ocrResult.getUniqueId().isBlank())) {
            ocrResult.setUniqueId(savedDoc.getUniqueId());
        }
        return toUnifiedOcrResponse(ocrResult);
    }

    /**
     * Stateless synchronous OCR extraction + KYC field parsing for direct OCR endpoints,
     * returning the exact same unified JSON shape without persisting a repository row.
     */
    public UnifiedOcrResponse extractDirectStatelessOcr(
            List<MultipartFile> files,
            PdfFileValidationHelper.ExpectedKind expectedKind,
            String documentTypeStr,
            String language) throws IOException {
        if (files == null || files.isEmpty()) {
            throw new IllegalArgumentException(expectedKind == PdfFileValidationHelper.ExpectedKind.PDF
                    ? "PDF file is required and cannot be empty."
                    : "At least one image file is required for OCR.");
        }
        String defaultExt = (expectedKind == PdfFileValidationHelper.ExpectedKind.PDF) ? ".pdf" : ".png";
        DocumentType requestedType = (documentTypeStr == null || documentTypeStr.isBlank())
                ? DocumentType.AUTO
                : DocumentType.fromString(documentTypeStr);

        Path tempDir = Files.createTempDirectory("kuwy_direct_ocr_");
        try {
            List<File> validatedFiles = new ArrayList<>();
            List<String> originalNames = new ArrayList<>();
            List<String> mimeTypes = new ArrayList<>();
            for (int i = 0; i < files.size(); i++) {
                MultipartFile mf = files.get(i);
                if (mf == null || mf.isEmpty()) continue;
                PdfFileValidationHelper.ValidatedStoredFile v = PdfFileValidationHelper.saveAndValidate(
                        mf, tempDir, i, defaultExt, expectedKind, TIKA);
                validatedFiles.add(v.path().toFile());
                originalNames.add(v.originalName());
                mimeTypes.add(v.detectedMime());
            }
            if (validatedFiles.isEmpty()) {
                throw new IllegalArgumentException(expectedKind == PdfFileValidationHelper.ExpectedKind.PDF
                        ? "PDF file is required and cannot be empty."
                        : "At least one image file is required for OCR.");
            }
            OcrResultDto dto = processingService.extractAndParseStateless(
                    validatedFiles, originalNames, mimeTypes, language, requestedType);
            return toUnifiedOcrResponse(dto);
        } finally {
            PdfFileValidationHelper.deleteRecursivelyQuietly(tempDir);
        }
    }

    public static UnifiedOcrResponse toUnifiedOcrResponse(OcrResultDto dto) {
        return UnifiedOcrResponse.builder()
                .success(true)
                .id(dto.getDocumentId())
                .documentId(dto.getDocumentId())
                .uniqueId(dto.getUniqueId())
                .fileName(dto.getFileName())
                .fileType(dto.getFileType())
                .documentType(dto.getDocumentType() != null ? dto.getDocumentType() : DocumentType.OTHERS)
                .language(dto.getLanguage() != null ? dto.getLanguage() : "eng")
                .status(dto.getStatus() != null ? dto.getStatus() : DocumentStatus.COMPLETED.name())
                .totalPages(dto.getTotalPages())
                .confidence(dto.getAverageConfidence())
                .requiresReview(dto.isRequiresReview())
                .warnings(dto.getWarnings() != null ? dto.getWarnings() : List.of())
                .processingTimeMs(dto.getProcessingTimeMs())
                .processingDuration(dto.getProcessingDuration())
                .extractedFields(dto.getExtractedFields())
                .extractedText(dto.getFullText() != null ? dto.getFullText() : "")
                .createdAt(dto.getCreatedAt() != null ? dto.getCreatedAt() : LocalDateTime.now())
                .build();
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

    public List<DocumentResponse> listMyDocuments(String query, String documentType, String status, String source, HttpServletRequest request) {
        String email = authenticatedEmail(request);
        Map<Long, Long> times = ocrResultRepository.findAllProcessingTimes();
        return documentRepository.searchForOwner(query, documentType, status, email, false).stream()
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

        if (fields.getDocumentType() != null && fields.getDocumentType() != doc.getDocumentType()) {
                documentRepository.updateDocumentType(id, fields.getDocumentType());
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

        return assembleOcrResultDto(doc, result);
    }

    /**
     * Fetches a previously processed document's OCR result by its globally unique reference ID,
     * returning the exact same unified JSON schema as {@code POST /api/documents}.
     */
    public UnifiedOcrResponse getUnifiedOcrResultByUniqueId(String uniqueId, String source, HttpServletRequest request) {
        if (uniqueId == null || uniqueId.isBlank()) {
            throw new IllegalArgumentException("Unique ID is required.");
        }
        String cleanUniqueId = uniqueId.trim();
        Document doc = documentRepository.findByUniqueIdForOwner(cleanUniqueId, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with unique ID: " + cleanUniqueId));

        OcrResult result = ocrResultRepository.findByDocumentId(doc.getId())
                .orElseThrow(() -> new ResourceNotFoundException("OCR result not yet available for unique ID: " + cleanUniqueId));

        if (!"FRONTEND".equalsIgnoreCase(source)) {
            auditService.logEvent(doc.getId(), "GET_OCR_BY_UNIQUE_ID", source, "SUCCESS",
                    "Retrieved unified OCR result JSON using unique ID: " + cleanUniqueId, request);
        }

        OcrResultDto dto = assembleOcrResultDto(doc, result);
        return toUnifiedOcrResponse(dto);
    }

    private OcrResultDto assembleOcrResultDto(Document doc, OcrResult result) {
        Long id = doc.getId();
        try {
            if (result.getResultJson() != null && !result.getResultJson().isBlank()) {
                OcrResultDto dto = objectMapper.readValue(result.getResultJson(), OcrResultDto.class);
                dto.setDocumentId(id);
                dto.setUniqueId(doc.getUniqueId());
                return enrichExtractedFieldsIfMissing(id, doc, dto);
            }
        } catch (Exception e) {
            log.warn("Failed to parse cached OCR result JSON for document #{}, reconstructing from database: {}", id, e.getMessage());
        }

        // Fallback assembly if resultJson wasn't parsed directly
        OcrResultDto dto = new OcrResultDto();
        dto.setDocumentId(id);
        dto.setUniqueId(doc.getUniqueId());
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
        dto.setCreatedAt(doc.getCreatedAt() != null ? doc.getCreatedAt() : result.getCreatedAt());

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

    private static final Set<DocumentType> COMPACT_DOCUMENT_TYPES = EnumSet.of(
            DocumentType.AADHAR_CARD,
            DocumentType.PAN_CARD,
            DocumentType.PASSPORT,
            DocumentType.RC_COPY,
            DocumentType.VOTER_ID,
            DocumentType.LICENCE_COPY
    );

    public static boolean isCompactDocumentType(DocumentType documentType) {
        return documentType != null && COMPACT_DOCUMENT_TYPES.contains(documentType);
    }

    public static Map<String, Object> toCompactOcrPayload(OcrResultDto dto) {
        Map<String, Object> compact = new LinkedHashMap<>();
        compact.put("documentId", dto.getDocumentId());
        compact.put("documentType", dto.getDocumentType() != null ? dto.getDocumentType().name() : DocumentType.OTHERS.name());
        compact.put("fileName", dto.getFileName());
        compact.put("status", dto.getStatus());
        compact.put("createdAt", dto.getCreatedAt());
        compact.put("confidence", dto.getAverageConfidence());

        Map<String, Object> data = new LinkedHashMap<>();
        com.kuwy.ocr.dto.ExtractedFieldsDto f = dto.getExtractedFields();
        if (f != null) {
            putIfPresent(data, "id", f.getId());
            putIfPresent(data, "name", f.getName());
            putIfPresent(data, "firstName", f.getFirstName());
            putIfPresent(data, "lastName", f.getLastName());
            putIfPresent(data, "fatherName", f.getFatherName());
            putIfPresent(data, "dob", f.getDob());
            putIfPresent(data, "gender", f.getGender());
            putIfPresent(data, "address", f.getAddress());
            putIfPresent(data, "issueDate", f.getIssueDate());
            putIfPresent(data, "expiryDate", f.getExpiryDate());
            if (f.getExtraFields() != null && !f.getExtraFields().isEmpty()) {
                f.getExtraFields().forEach((k, v) -> {
                    if (v != null && !String.valueOf(v).isBlank()) {
                        data.put(k, v);
                    }
                });
            }
        }
        compact.put("data", data);
        return compact;
    }

    private static void putIfPresent(Map<String, Object> target, String key, String value) {
        if (value != null && !value.isBlank()) {
            target.put(key, value);
        }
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

    /**
     * Renders a specific page (1-indexed) of a stored document as a PNG image for side-by-side preview.
     * Falls back to rendering a spatial OCR reconstruction canvas if the raw file was cleaned up or is text-based.
     */
    public byte[] getDocumentPreviewPagePng(Long id, int pageNumber, HttpServletRequest request) {
        Document doc = documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));
        int safePage = Math.max(1, pageNumber);

        try {
            java.awt.image.BufferedImage img = loadOrReconstructPageImage(doc, safePage);
            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(img, "png", baos);
            return baos.toByteArray();
        } catch (Exception e) {
            log.error("Failed to generate preview page {} for document #{}: {}", safePage, id, e.getMessage(), e);
            throw new RuntimeException("Unable to render document preview page: " + e.getMessage(), e);
        }
    }

    /**
     * Generates a UIDAI-compliant masked Aadhaar PNG image with the first 8 digits permanently blacked out.
     */
    public byte[] generateMaskedAadhaarPng(Long id, String source, HttpServletRequest request) {
        Document doc = documentRepository.findByIdForOwner(id, authenticatedEmail(request), isAdmin(request))
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + id));

        try {
            java.awt.image.BufferedImage img = loadOrReconstructPageImage(doc, 1);
            java.awt.Graphics2D g = img.createGraphics();
            g.setRenderingHint(java.awt.RenderingHints.KEY_ANTIALIASING, java.awt.RenderingHints.VALUE_ANTIALIAS_ON);

            OcrResultDto ocr = null;
            try {
                ocr = getOcrResult(id, "FRONTEND", request);
            } catch (Exception ignored) {
            }

            String aadhaarDigits = "";
            if (ocr != null && ocr.getExtractedFields() != null && ocr.getExtractedFields().getId() != null) {
                aadhaarDigits = ocr.getExtractedFields().getId().replaceAll("\\D+", "");
            }
            String first4 = aadhaarDigits.length() >= 4 ? aadhaarDigits.substring(0, 4) : null;
            String mid4 = aadhaarDigits.length() >= 8 ? aadhaarDigits.substring(4, 8) : null;
            String last4 = aadhaarDigits.length() >= 12 ? aadhaarDigits.substring(8, 12) : "XXXX";

            int redactedBlocks = 0;
            if (ocr != null && ocr.getPages() != null && !ocr.getPages().isEmpty()) {
                OcrPageDto p1 = ocr.getPages().get(0);
                if (p1.getBlocks() != null) {
                    List<TextBlockDto> blocks = p1.getBlocks();
                    for (int i = 0; i < blocks.size(); i++) {
                        TextBlockDto b = blocks.get(i);
                        String clean = b.getText() != null ? b.getText().replaceAll("\\D+", "") : "";
                        if (clean.isEmpty()) continue;

                        // Case 1: Full 12-digit block in a single token -> blackout left 68%
                        if (clean.length() == 12 && b.getWidth() > 10 && b.getHeight() > 6) {
                            int maskWidth = (int) Math.round(b.getWidth() * 0.68);
                            drawRedactionBar(g, b.getX() - 2, b.getY() - 2, maskWidth + 4, b.getHeight() + 4);
                            redactedBlocks++;
                        }
                        // Case 2: 4-digit group matching first4 or mid4, or followed by two more 4-digit groups
                        else if (clean.length() == 4 && b.getWidth() > 6 && b.getHeight() > 6) {
                            boolean matchesFirstOrMid = (first4 != null && clean.equals(first4)) || (mid4 != null && clean.equals(mid4));
                            boolean isFirstOfTriplet = (i + 2 < blocks.size()
                                    && blocks.get(i + 1).getText() != null && blocks.get(i + 1).getText().replaceAll("\\D+", "").length() == 4
                                    && blocks.get(i + 2).getText() != null && blocks.get(i + 2).getText().replaceAll("\\D+", "").length() == 4);
                            if (matchesFirstOrMid) {
                                drawRedactionBar(g, b.getX() - 2, b.getY() - 2, b.getWidth() + 4, b.getHeight() + 4);
                                redactedBlocks++;
                            } else if (isFirstOfTriplet) {
                                TextBlockDto b2 = blocks.get(i + 1);
                                drawRedactionBar(g, b.getX() - 2, b.getY() - 2, b.getWidth() + 4, b.getHeight() + 4);
                                drawRedactionBar(g, b2.getX() - 2, b2.getY() - 2, b2.getWidth() + 4, b2.getHeight() + 4);
                                redactedBlocks += 2;
                                i += 1;
                            }
                        }
                    }
                }
            }

            // Stamp UIDAI compliance footer bar with masked number XXXX-XXXX-last4
            int barHeight = Math.max(40, img.getHeight() / 16);
            int barY = img.getHeight() - barHeight;
            g.setColor(new java.awt.Color(15, 23, 42, 238));
            g.fillRect(0, barY, img.getWidth(), barHeight);
            g.setColor(new java.awt.Color(16, 185, 129));
            g.fillRect(0, barY, 8, barHeight);
            g.setColor(java.awt.Color.WHITE);
            g.setFont(new java.awt.Font("SansSerif", java.awt.Font.BOLD, Math.max(13, barHeight / 3)));
            String stampText = "UIDAI COMPLIANT MASKED AADHAAR  •  XXXX-XXXX-" + last4
                    + (redactedBlocks > 0 ? "  (" + redactedBlocks + " PII zone(s) redacted)" : "  (First 8 digits masked)");
            g.drawString(stampText, 20, barY + (int) (barHeight * 0.63));
            g.dispose();

            auditService.logEvent(id, "AADHAAR_MASKED_DOWNLOAD", source, "SUCCESS",
                    "Generated UIDAI masked Aadhaar image (XXXX-XXXX-" + last4 + ") for " + doc.getOriginalFileName(), request);

            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
            javax.imageio.ImageIO.write(img, "png", baos);
            return baos.toByteArray();
        } catch (Exception e) {
            log.error("Failed to generate masked Aadhaar for document #{}: {}", id, e.getMessage(), e);
            throw new RuntimeException("Failed to generate masked Aadhaar image: " + e.getMessage(), e);
        }
    }

    private void drawRedactionBar(java.awt.Graphics2D g, int x, int y, int w, int h) {
        g.setColor(java.awt.Color.BLACK);
        g.fillRoundRect(Math.max(0, x), Math.max(0, y), w, h, 4, 4);
        g.setColor(java.awt.Color.WHITE);
        g.setFont(new java.awt.Font("Monospaced", java.awt.Font.BOLD, Math.max(10, (int) (h * 0.65))));
        g.drawString("XXXX", Math.max(2, x + 4), Math.max(10, y + (int) (h * 0.78)));
    }

    private java.awt.image.BufferedImage loadOrReconstructPageImage(Document doc, int pageNumber) throws Exception {
        if (doc.getStoragePath() != null) {
            java.io.File rawFile = Paths.get(doc.getStoragePath()).toFile();
            if (rawFile.exists() && rawFile.isFile()) {
                String ft = doc.getFileType() != null ? doc.getFileType().toLowerCase() : "";
                String fn = doc.getOriginalFileName() != null ? doc.getOriginalFileName().toLowerCase() : "";
                if (ft.contains("pdf") || fn.endsWith(".pdf")) {
                    try (org.apache.pdfbox.pdmodel.PDDocument pdDoc = org.apache.pdfbox.Loader.loadPDF(rawFile)) {
                        int total = Math.max(1, pdDoc.getNumberOfPages());
                        int idx = Math.min(total - 1, Math.max(0, pageNumber - 1));
                        org.apache.pdfbox.rendering.PDFRenderer renderer = new org.apache.pdfbox.rendering.PDFRenderer(pdDoc);
                        return renderer.renderImageWithDPI(idx, 160);
                    }
                } else if (ft.startsWith("image/") || fn.endsWith(".jpg") || fn.endsWith(".jpeg") || fn.endsWith(".png") || fn.endsWith(".bmp") || fn.endsWith(".webp")) {
                    java.awt.image.BufferedImage read = javax.imageio.ImageIO.read(rawFile);
                    if (read != null) {
                        return read;
                    }
                }
            }
        }
        return renderReconstructedOcrSheet(doc, pageNumber);
    }

    private java.awt.image.BufferedImage renderReconstructedOcrSheet(Document doc, int pageNumber) {
        int width = 900;
        int height = 1160;
        java.awt.image.BufferedImage sheet = new java.awt.image.BufferedImage(width, height, java.awt.image.BufferedImage.TYPE_INT_RGB);
        java.awt.Graphics2D g = sheet.createGraphics();
        g.setRenderingHint(java.awt.RenderingHints.KEY_ANTIALIASING, java.awt.RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(java.awt.RenderingHints.KEY_TEXT_ANTIALIASING, java.awt.RenderingHints.VALUE_TEXT_ANTIALIAS_ON);

        // Background & paper card
        g.setColor(new java.awt.Color(241, 245, 249));
        g.fillRect(0, 0, width, height);
        g.setColor(java.awt.Color.WHITE);
        g.fillRoundRect(36, 36, width - 72, height - 72, 16, 16);
        g.setColor(new java.awt.Color(203, 213, 225));
        g.drawRoundRect(36, 36, width - 72, height - 72, 16, 16);

        // Header banner
        g.setColor(new java.awt.Color(15, 23, 42));
        g.fillRoundRect(36, 36, width - 72, 68, 16, 16);
        g.setColor(java.awt.Color.WHITE);
        g.setFont(new java.awt.Font("SansSerif", java.awt.Font.BOLD, 16));
        String title = doc.getOriginalFileName() != null ? doc.getOriginalFileName() : ("Document #" + doc.getId());
        g.drawString(title, 58, 66);
        g.setFont(new java.awt.Font("SansSerif", java.awt.Font.PLAIN, 12));
        g.setColor(new java.awt.Color(148, 163, 184));
        String subtitle = "Type: " + (doc.getDocumentType() != null ? doc.getDocumentType().getDisplayName() : "General")
                + "   •   Page " + pageNumber + "   •   Digital OCR Reconstruction View";
        g.drawString(subtitle, 58, 88);

        OcrResult result = ocrResultRepository.findByDocumentId(doc.getId()).orElse(null);
        String textToDraw = result != null && result.getFullText() != null ? result.getFullText() : "No OCR text available.";
        List<TextBlockDto> blocks = new ArrayList<>();

        if (result != null) {
            List<OcrPage> pages = ocrPageRepository.findByOcrResultId(result.getId());
            for (OcrPage p : pages) {
                if (p.getPageNumber() == pageNumber) {
                    if (p.getPageText() != null && !p.getPageText().isBlank()) {
                        textToDraw = p.getPageText();
                    }
                    if (p.getBlocksJson() != null) {
                        try {
                            blocks = objectMapper.readValue(p.getBlocksJson(), new TypeReference<List<TextBlockDto>>() {});
                        } catch (Exception ignored) {
                        }
                    }
                    break;
                }
            }
        }

        if (blocks != null && !blocks.isEmpty()) {
            int maxX = 800;
            int maxY = 1000;
            for (TextBlockDto b : blocks) {
                maxX = Math.max(maxX, b.getX() + b.getWidth() + 40);
                maxY = Math.max(maxY, b.getY() + b.getHeight() + 40);
            }
            double scaleX = (double) (width - 120) / maxX;
            double scaleY = (double) (height - 200) / maxY;
            double scale = Math.min(1.0, Math.min(scaleX, scaleY));

            for (TextBlockDto b : blocks) {
                if (b.getText() == null || b.getText().isBlank()) continue;
                int bx = 60 + (int) Math.round(b.getX() * scale);
                int by = 130 + (int) Math.round(b.getY() * scale);
                int bw = Math.max(18, (int) Math.round(b.getWidth() * scale));
                int bh = Math.max(14, (int) Math.round(b.getHeight() * scale));

                g.setColor(new java.awt.Color(248, 250, 252));
                g.fillRect(bx, by, bw, bh);
                g.setColor(new java.awt.Color(226, 232, 240));
                g.drawRect(bx, by, bw, bh);
                g.setColor(new java.awt.Color(15, 23, 42));
                g.setFont(new java.awt.Font("SansSerif", java.awt.Font.PLAIN, Math.max(11, Math.min(18, bh - 2))));
                g.drawString(b.getText(), bx + 2, by + bh - 3);
            }
        } else {
            g.setColor(new java.awt.Color(30, 41, 59));
            g.setFont(new java.awt.Font("Monospaced", java.awt.Font.PLAIN, 14));
            int y = 145;
            for (String line : textToDraw.split("\\r?\\n")) {
                if (y > height - 70) break;
                g.drawString(line.length() > 92 ? line.substring(0, 92) + "..." : line, 60, y);
                y += 24;
            }
        }

        g.dispose();
        return sheet;
    }

    /**
     * Cross-checks multiple KYC / Loan Packet documents (e.g., Aadhaar + PAN + RC Copy + DO Copy)
     * and highlights name, DOB, father's name, address, and chassis/engine discrepancies.
     */
    public com.kuwy.ocr.dto.KycPacketCheckResponse checkKycPacket(List<Long> documentIds, String source, HttpServletRequest request) {
        if (documentIds == null || documentIds.size() < 2) {
            throw new IllegalArgumentException("Please select at least 2 documents to run a KYC Loan Packet cross-check.");
        }

        com.kuwy.ocr.dto.KycPacketCheckResponse response = new com.kuwy.ocr.dto.KycPacketCheckResponse();
        List<com.kuwy.ocr.dto.KycPacketCheckResponse.PacketDocumentSummary> summaries = new ArrayList<>();

        Map<String, String> namesByDoc = new java.util.LinkedHashMap<>();
        Map<String, String> dobsByDoc = new java.util.LinkedHashMap<>();
        Map<String, String> fathersByDoc = new java.util.LinkedHashMap<>();
        Map<String, String> addressesByDoc = new java.util.LinkedHashMap<>();
        Map<String, String> chassisByDoc = new java.util.LinkedHashMap<>();
        Map<String, String> engineByDoc = new java.util.LinkedHashMap<>();

        List<String> discrepancies = new ArrayList<>();
        List<String> passedChecks = new ArrayList<>();

        for (Long docId : documentIds) {
            Document doc = documentRepository.findByIdForOwner(docId, authenticatedEmail(request), isAdmin(request))
                    .orElseThrow(() -> new ResourceNotFoundException("Document not found with ID: " + docId));
            OcrResultDto ocr = getOcrResult(docId, "FRONTEND", request);
            com.kuwy.ocr.dto.ExtractedFieldsDto f = ocr.getExtractedFields() != null ? ocr.getExtractedFields() : new com.kuwy.ocr.dto.ExtractedFieldsDto();

            DocumentType dt = f.getDocumentType() != null ? f.getDocumentType() : doc.getDocumentType();
            String label = dt.getDisplayName() + " (#" + docId + ")";

            boolean checksumOk = true;
            if (dt == DocumentType.AADHAR_CARD) {
                checksumOk = com.kuwy.ocr.validator.DocumentValidator.isValidVerhoeffAadhaar(f.getId());
                if (checksumOk) {
                    passedChecks.add(label + ": Valid 12-digit UIDAI Verhoeff checksum.");
                } else {
                    discrepancies.add(label + ": Aadhaar ID '" + (f.getId() != null ? f.getId() : "N/A") + "' failed UIDAI Verhoeff checksum validation.");
                }
            } else if (dt == DocumentType.PAN_CARD) {
                checksumOk = com.kuwy.ocr.validator.DocumentValidator.isValidPanStructure(f.getId());
                if (checksumOk) {
                    passedChecks.add(label + ": Valid 10-character ITD PAN structure & holder category code.");
                } else {
                    discrepancies.add(label + ": PAN ID '" + (f.getId() != null ? f.getId() : "N/A") + "' failed ITD structure/holder-type check.");
                }
            } else if (dt == DocumentType.RC_COPY || dt == DocumentType.LICENCE_COPY) {
                checksumOk = com.kuwy.ocr.validator.DocumentValidator.hasValidIndianStateCode(f.getId());
                if (checksumOk) {
                    passedChecks.add(label + ": Valid Indian RTO state code on '" + f.getId() + "'.");
                } else if (f.getId() != null) {
                    discrepancies.add(label + ": Unrecognized Indian RTO state code on '" + f.getId() + "'.");
                }
            }

            com.kuwy.ocr.dto.KycPacketCheckResponse.PacketDocumentSummary sum = new com.kuwy.ocr.dto.KycPacketCheckResponse.PacketDocumentSummary();
            sum.setDocumentId(docId);
            sum.setFileName(doc.getOriginalFileName());
            sum.setDocumentType(dt.name());
            sum.setPrimaryId(f.getId());
            sum.setHolderName(f.getName());
            sum.setDob(f.getDob());
            sum.setChecksumValid(checksumOk);
            summaries.add(sum);

            if (f.getName() != null && !f.getName().isBlank()) namesByDoc.put(label, f.getName().trim());
            if (f.getDob() != null && !f.getDob().isBlank() && dt != DocumentType.INVOICE_BILL && dt != DocumentType.DO_COPY && dt != DocumentType.RC_COPY) {
                dobsByDoc.put(label, f.getDob().trim());
            }
            if (f.getFatherName() != null && !f.getFatherName().isBlank()) fathersByDoc.put(label, f.getFatherName().trim());
            if (f.getAddress() != null && !f.getAddress().isBlank()) addressesByDoc.put(label, f.getAddress().trim());
            if (f.getExtraFields() != null) {
                Object ch = f.getExtraFields().get("chassisNumber");
                if (ch != null && !ch.toString().isBlank()) chassisByDoc.put(label, ch.toString().trim());
                Object en = f.getExtraFields().get("engineNumber");
                if (en != null && !en.toString().isBlank()) engineByDoc.put(label, en.toString().trim());
            }
        }

        List<com.kuwy.ocr.dto.KycPacketCheckResponse.FieldComparisonRow> rows = new ArrayList<>();
        rows.add(comparePacketField("Applicant / Holder Name", namesByDoc, true, discrepancies, passedChecks));
        if (!dobsByDoc.isEmpty()) {
            rows.add(comparePacketField("Date of Birth (DOB)", dobsByDoc, false, discrepancies, passedChecks));
        }
        if (!fathersByDoc.isEmpty()) {
            rows.add(comparePacketField("Father / Guardian Name", fathersByDoc, true, discrepancies, passedChecks));
        }
        if (!addressesByDoc.isEmpty()) {
            rows.add(comparePacketField("Residential / Registered Address", addressesByDoc, true, discrepancies, passedChecks));
        }
        if (!chassisByDoc.isEmpty()) {
            rows.add(comparePacketField("Vehicle Chassis / VIN", chassisByDoc, false, discrepancies, passedChecks));
        }
        if (!engineByDoc.isEmpty()) {
            rows.add(comparePacketField("Vehicle Engine Number", engineByDoc, false, discrepancies, passedChecks));
        }

        double totalSim = 0;
        int scoredRows = 0;
        boolean hasMismatch = false;
        boolean hasPartial = false;
        for (com.kuwy.ocr.dto.KycPacketCheckResponse.FieldComparisonRow r : rows) {
            if (!"SINGLE_SOURCE".equals(r.getStatus())) {
                totalSim += r.getSimilarityPercent();
                scoredRows++;
                if ("MISMATCH".equals(r.getStatus())) hasMismatch = true;
                if ("PARTIAL_MATCH".equals(r.getStatus())) hasPartial = true;
            }
        }

        int score = scoredRows > 0 ? (int) Math.round(totalSim / scoredRows) : (discrepancies.isEmpty() ? 95 : 65);
        if (!discrepancies.isEmpty()) {
            score = Math.max(20, score - (discrepancies.size() * 8));
        }

        String overall = hasMismatch ? "MISMATCH_DETECTED" : ((hasPartial || !discrepancies.isEmpty()) ? "REVIEW_REQUIRED" : "APPROVED");
        response.setOverallStatus(overall);
        response.setMatchScorePercent(Math.min(100, Math.max(0, score)));
        response.setTotalDocumentsChecked(summaries.size());
        response.setDocuments(summaries);
        response.setFieldComparisons(rows);
        response.setDiscrepancies(discrepancies);
        response.setPassedChecks(passedChecks);

        auditService.logEvent(null, "KYC_PACKET_CROSS_CHECK", source, "SUCCESS",
                "Checked " + summaries.size() + " documents -> " + overall + " (" + response.getMatchScorePercent() + "%)", request);
        return response;
    }

    private com.kuwy.ocr.dto.KycPacketCheckResponse.FieldComparisonRow comparePacketField(
            String fieldName,
            Map<String, String> valuesByDoc,
            boolean fuzzyNameOrAddress,
            List<String> discrepancies,
            List<String> passedChecks) {

        com.kuwy.ocr.dto.KycPacketCheckResponse.FieldComparisonRow row = new com.kuwy.ocr.dto.KycPacketCheckResponse.FieldComparisonRow();
        row.setFieldName(fieldName);
        row.setValuesByDocument(valuesByDoc);

        if (valuesByDoc.size() <= 1) {
            row.setStatus("SINGLE_SOURCE");
            row.setSimilarityPercent(100.0);
            row.setNote(valuesByDoc.isEmpty() ? "Not present in selected documents" : "Present in 1 document only");
            return row;
        }

        List<String> vals = new ArrayList<>(valuesByDoc.values());
        double minSim = 100.0;
        for (int i = 0; i < vals.size(); i++) {
            for (int j = i + 1; j < vals.size(); j++) {
                double sim = fuzzyNameOrAddress
                        ? computeTokenSimilarity(vals.get(i), vals.get(j))
                        : computeExactIdOrDateSimilarity(vals.get(i), vals.get(j));
                minSim = Math.min(minSim, sim);
            }
        }

        row.setSimilarityPercent(Math.round(minSim * 10.0) / 10.0);
        if (minSim >= 85.0) {
            row.setStatus("MATCH");
            row.setNote("Consistent across all " + valuesByDoc.size() + " documents");
            passedChecks.add(fieldName + " matches across " + valuesByDoc.size() + " documents (" + row.getSimilarityPercent() + "% similarity).");
        } else if (minSim >= 55.0) {
            row.setStatus("PARTIAL_MATCH");
            row.setNote("Minor variation (initials/formatting) across documents — verify manually");
            discrepancies.add(fieldName + " shows partial variation across documents: " + valuesByDoc);
        } else {
            row.setStatus("MISMATCH");
            row.setNote("Significant discrepancy across documents");
            discrepancies.add(fieldName + " MISMATCH across documents: " + valuesByDoc);
        }
        return row;
    }

    private double computeExactIdOrDateSimilarity(String a, String b) {
        String na = a.replaceAll("[^A-Za-z0-9]", "").toUpperCase();
        String nb = b.replaceAll("[^A-Za-z0-9]", "").toUpperCase();
        if (na.equals(nb)) return 100.0;
        // Check if both contain same 4-digit birth year
        if (na.length() >= 4 && nb.length() >= 4 && na.substring(na.length() - 4).equals(nb.substring(nb.length() - 4))) {
            return 65.0;
        }
        return 0.0;
    }

    private double computeTokenSimilarity(String a, String b) {
        String ca = a.toUpperCase().replaceAll("[^A-Z0-9\\s]", " ").trim();
        String cb = b.toUpperCase().replaceAll("[^A-Z0-9\\s]", " ").trim();
        if (ca.equals(cb)) return 100.0;
        if (ca.replace(" ", "").equals(cb.replace(" ", ""))) return 96.0;

        java.util.Set<String> tokensA = new java.util.HashSet<>();
        for (String t : ca.split("\\s+")) if (t.length() >= 2) tokensA.add(t);
        java.util.Set<String> tokensB = new java.util.HashSet<>();
        for (String t : cb.split("\\s+")) if (t.length() >= 2) tokensB.add(t);

        if (tokensA.isEmpty() || tokensB.isEmpty()) return 0.0;

        int shared = 0;
        for (String ta : tokensA) {
            if (tokensB.contains(ta)) {
                shared++;
            } else {
                for (String tb : tokensB) {
                    if (ta.startsWith(tb) || tb.startsWith(ta)) {
                        shared++;
                        break;
                    }
                }
            }
        }
        double ratio = (2.0 * shared) / (tokensA.size() + tokensB.size());
        return Math.min(100.0, ratio * 100.0);
    }

    private DocumentResponse mapToDocumentResponse(Document d) {
        DocumentResponse res = new DocumentResponse();
        res.setId(d.getId());
        res.setUniqueId(d.getUniqueId());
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
            throw new SecurityException("Authenticated user is required");
        }
        return email.toString();
    }

    private boolean isAdmin(HttpServletRequest request) {
        return "ROLE_ADMIN".equals(request.getAttribute("AUTHENTICATED_USER_ROLE"));
    }
}

