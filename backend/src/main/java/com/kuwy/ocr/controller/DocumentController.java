package com.kuwy.ocr.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.dto.DocumentResponse;
import com.kuwy.ocr.dto.DocumentStatusResponse;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.UnifiedOcrResponse;
import com.kuwy.ocr.security.SecuritySanitizer;
import com.kuwy.ocr.service.DocumentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/documents")
@Tag(name = "Document OCR Controller", description = "Endpoints for uploading documents, polling status, and retrieving OCR results")
public class DocumentController {

    private static final Logger log = LoggerFactory.getLogger(DocumentController.class);

    private final DocumentService documentService;
    private final com.kuwy.ocr.service.AuditService auditService;
    private final ObjectMapper objectMapper;

    public DocumentController(DocumentService documentService,
                              com.kuwy.ocr.service.AuditService auditService,
                              ObjectMapper objectMapper) {
        this.documentService = documentService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    private String resolveSource(HttpServletRequest request, String explicitSource) {
        if (explicitSource != null && !explicitSource.isBlank()) {
            return SecuritySanitizer.sanitizeClientSource(explicitSource, "API");
        }
        return SecuritySanitizer.sanitizeClientSource(request.getHeader("X-Client-Source"), "API");
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Upload a document and immediately return extracted OCR text & structured KYC JSON")
    public ResponseEntity<UnifiedOcrResponse> uploadDocument(
            @Parameter(description = "Document file (.jpg, .png, .pdf, .txt, .doc, .docx)")
            @RequestParam("file") MultipartFile file,
            @Parameter(description = "Document type: AUTO, AADHAR_CARD, PAN_CARD, RC_COPY, VOTER_ID, PASSPORT, LICENCE_COPY, INVOICE_BILL, DO_COPY, OTHERS")
            @RequestParam(value = "documentType", defaultValue = "AUTO") String documentType,
            @Parameter(description = "Language code (default: eng)")
            @RequestParam(value = "language", defaultValue = "eng") String language,
            @Parameter(description = "Optional HTTPS/HTTP webhook callback URL invoked when OCR finishes")
            @RequestParam(value = "webhookUrl", required = false) String webhookUrl,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        UnifiedOcrResponse response = documentService.uploadDocument(file, documentType, language, webhookUrl, source, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping
    @Operation(summary = "List and search documents with multi-criteria filters (Administrator only)")
    public ResponseEntity<List<DocumentResponse>> listDocuments(
            @Parameter(description = "Full-text search query across file name, extracted text, and fields")
            @RequestParam(value = "query", required = false) String query,
            @Parameter(description = "Document type filter (e.g. AADHAR_CARD, PAN_CARD, RC_COPY)")
            @RequestParam(value = "documentType", required = false) String documentType,
            @Parameter(description = "Processing status filter (e.g. COMPLETED, FAILED, PROCESSING)")
            @RequestParam(value = "status", required = false) String status,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        if (!"ROLE_ADMIN".equals(request.getAttribute("AUTHENTICATED_USER_ROLE"))) {
            throw new SecurityException("Administrator access is required to view the document repository");
        }
        String source = resolveSource(request, sourceHeader);
        return ResponseEntity.ok(documentService.listDocuments(query, documentType, status, source, request));
    }

    @GetMapping("/my")
    @Operation(summary = "List and search documents uploaded by the currently authenticated user")
    public ResponseEntity<List<DocumentResponse>> listMyDocuments(
            @RequestParam(value = "query", required = false) String query,
            @RequestParam(value = "documentType", required = false) String documentType,
            @RequestParam(value = "status", required = false) String status,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        return ResponseEntity.ok(documentService.listMyDocuments(query, documentType, status, source, request));
    }

    @PostMapping("/kyc-packet-check")
    @Operation(summary = "Cross-check multiple KYC / Loan Packet documents for Name, DOB, Address, and Chassis consistency")
    public ResponseEntity<com.kuwy.ocr.dto.KycPacketCheckResponse> checkKycPacket(
            @RequestBody com.kuwy.ocr.dto.KycPacketCheckRequest packetRequest,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        return ResponseEntity.ok(documentService.checkKycPacket(packetRequest.getDocumentIds(), source, request));
    }

    @GetMapping(value = "/{id}/file")
    @Operation(summary = "Stream original document file or rendered preview image inline")
    public ResponseEntity<byte[]> getDocumentFile(
            @PathVariable("id") Long id,
            @RequestParam(value = "page", defaultValue = "1") int page,
            HttpServletRequest request) {

        byte[] png = documentService.getDocumentPreviewPagePng(id, page, request);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"document_" + id + "_page_" + page + ".png\"")
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=60")
                .body(png);
    }

    @GetMapping(value = "/{id}/preview-page", produces = MediaType.IMAGE_PNG_VALUE)
    @Operation(summary = "Render a specific document page (1-indexed) as PNG for side-by-side OCR preview")
    public ResponseEntity<byte[]> previewDocumentPage(
            @PathVariable("id") Long id,
            @RequestParam(value = "page", defaultValue = "1") int page,
            HttpServletRequest request) {

        byte[] png = documentService.getDocumentPreviewPagePng(id, page, request);
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=60")
                .body(png);
    }

    @GetMapping(value = "/{id}/masked-download", produces = MediaType.IMAGE_PNG_VALUE)
    @Operation(summary = "Download UIDAI-compliant masked Aadhaar image with first 8 digits permanently blacked out")
    public ResponseEntity<Resource> downloadMaskedAadhaar(
            @PathVariable("id") Long id,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        DocumentResponse doc = documentService.getDocument(id, source, request);
        byte[] png = documentService.generateMaskedAadhaarPng(id, source, request);
        String baseName = doc.getOriginalFileName() != null ? doc.getOriginalFileName().replaceAll("\\.[^.]+$", "") : ("aadhaar_" + id);
        String safeFilename = SecuritySanitizer.sanitizeFilenameForHeader(baseName + "_masked_uidai.png", "masked_aadhaar.png");

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeFilename + "\"")
                .contentType(MediaType.IMAGE_PNG)
                .contentLength(png.length)
                .body(new ByteArrayResource(png));
    }

    @PutMapping("/{id}/fields")
    @Operation(summary = "Update and save user-corrected standardized extracted fields")
    public ResponseEntity<OcrResultDto> updateFields(
            @PathVariable("id") Long id,
            @RequestBody com.kuwy.ocr.dto.ExtractedFieldsDto fields,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        return ResponseEntity.ok(documentService.updateExtractedFields(id, fields, source, request));
    }

    @GetMapping(value = "/unique/{uniqueId}", produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Retrieve previously extracted OCR details in unified JSON format using the document uniqueId")
    public ResponseEntity<UnifiedOcrResponse> getOcrByUniqueId(
            @PathVariable("uniqueId") String uniqueId,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        return ResponseEntity.ok(documentService.getUnifiedOcrResultByUniqueId(uniqueId, source, request));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get document metadata, file details, and processing information")
    public ResponseEntity<DocumentResponse> getDocument(
            @PathVariable("id") Long id,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        return ResponseEntity.ok(documentService.getDocument(id, source, request));
    }

    @GetMapping("/{id}/status")
    @Operation(summary = "Check asynchronous processing status (UPLOADED, QUEUED, PROCESSING, COMPLETED, FAILED)")
    public ResponseEntity<DocumentStatusResponse> getStatus(
            @PathVariable("id") Long id,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        return ResponseEntity.ok(documentService.getDocumentStatus(id, source, request));
    }

    @GetMapping("/{id}/result")
    @Operation(summary = "Get OCR result as structured JSON (supports ?compact=true for key extracted fields only)")
    public ResponseEntity<?> getResult(
            @PathVariable("id") Long id,
            @RequestParam(value = "compact", required = false, defaultValue = "false") boolean compact,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        OcrResultDto dto = documentService.getOcrResult(id, source, request);
        if (compact) {
            return ResponseEntity.ok(DocumentService.toCompactOcrPayload(dto));
        }
        return ResponseEntity.ok(dto);
    }

    @GetMapping(value = "/{id}/text", produces = MediaType.TEXT_PLAIN_VALUE)
    @Operation(summary = "Get plain extracted text from document")
    public ResponseEntity<String> getExtractedText(
            @PathVariable("id") Long id,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        return ResponseEntity.ok(documentService.getExtractedText(id, source, request));
    }

    @GetMapping("/{id}/result/download")
    @Operation(summary = "Download OCR extraction results as JSON or TXT format")
    public ResponseEntity<Resource> downloadResult(
            @PathVariable("id") Long id,
            @RequestParam(value = "format", defaultValue = "txt") String format,
            @RequestParam(value = "compact", required = false) Boolean compact,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        DocumentResponse doc = documentService.getDocument(id, source, request);
        byte[] data;
        String contentType;
        String filename;

        if ("json".equalsIgnoreCase(format)) {
            OcrResultDto resultDto = documentService.getOcrResult(id, source, request);
            boolean useCompact = compact != null
                    ? compact
                    : DocumentService.isCompactDocumentType(resultDto.getDocumentType());
            Object payload = useCompact ? DocumentService.toCompactOcrPayload(resultDto) : resultDto;
            try {
                data = objectMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(payload);
            } catch (Exception e) {
                log.error("Failed to serialize OCR result JSON for download of document #{}: {}", id, e.getMessage(), e);
                data = "{}".getBytes(StandardCharsets.UTF_8);
            }
            contentType = MediaType.APPLICATION_JSON_VALUE;
            filename = doc.getOriginalFileName() + "_ocr_result.json";
        } else {
            String text = documentService.getExtractedText(id, source, request);
            data = text.getBytes(StandardCharsets.UTF_8);
            contentType = MediaType.TEXT_PLAIN_VALUE;
            filename = doc.getOriginalFileName() + "_extracted.txt";
        }

        auditService.logEvent(id, "DOCUMENT_DOWNLOADED", source, "SUCCESS",
                "Downloaded extraction result (" + format.toUpperCase() + ") for " + doc.getOriginalFileName(), request);

        String safeFilename = SecuritySanitizer.sanitizeFilenameForHeader(filename, "ocr_result.txt");
        ByteArrayResource resource = new ByteArrayResource(data);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeFilename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .contentLength(data.length)
                .body(resource);
    }

    @PostMapping("/{id}/retry")
    @Operation(summary = "Retry OCR processing for a document")
    public ResponseEntity<Map<String, Object>> retry(
            @PathVariable("id") Long id,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        documentService.retryProcessing(id, source, request);
        return ResponseEntity.ok(Map.of(
                "documentId", id,
                "status", "QUEUED",
                "message", "Document reprocessing initiated"
        ));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a document, its database record, and related OCR results")
    public ResponseEntity<Map<String, Object>> deleteDocument(
            @PathVariable("id") Long id,
            @RequestHeader(value = "X-Client-Source", required = false) String sourceHeader,
            HttpServletRequest request) {

        String source = resolveSource(request, sourceHeader);
        documentService.deleteDocument(id, source, request);
        return ResponseEntity.ok(Map.of(
                "id", id,
                "deleted", true,
                "message", "Document successfully deleted"
        ));
    }
}

