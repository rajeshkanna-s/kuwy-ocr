package com.kuwy.ocr.service;

import com.kuwy.ocr.dto.AuditLogResponse;
import com.kuwy.ocr.model.ExtractionAudit;
import com.kuwy.ocr.repository.AuditRepository;
import com.kuwy.ocr.repository.DocumentRepository;
import com.kuwy.ocr.security.SecuritySanitizer;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AuditService {

    private final AuditRepository auditRepository;
    private final DocumentRepository documentRepository;

    public AuditService(AuditRepository auditRepository, DocumentRepository documentRepository) {
        this.auditRepository = auditRepository;
        this.documentRepository = documentRepository;
    }

    public void logEvent(Long documentId, String action, String source, String status, String details, HttpServletRequest request) {
        String ipAddress = "127.0.0.1";
        String userAgent = "unknown";

        if (request != null) {
            ipAddress = SecuritySanitizer.resolveTrustedClientIp(request);
            userAgent = SecuritySanitizer.sanitizeSingleLine(request.getHeader("User-Agent"), 250, "unknown");
        }
        action = SecuritySanitizer.sanitizeSingleLine(action, 64, "UNKNOWN");
        source = SecuritySanitizer.sanitizeClientSource(source, "API");
        status = SecuritySanitizer.sanitizeSingleLine(status, 32, "INFO");
        details = SecuritySanitizer.sanitizeSingleLine(details, 1000, "");

        ExtractionAudit audit = new ExtractionAudit();
        if (documentId != null && documentRepository.findById(documentId).isPresent()) {
            audit.setDocumentId(documentId);
        } else {
            audit.setDocumentId(null);
        }
        audit.setAction(action);
        audit.setSource(source != null ? source : "API");
        audit.setStatus(status);
        audit.setIpAddress(ipAddress);
        audit.setUserAgent(userAgent);
        audit.setDetails(details);

        auditRepository.save(audit);

        // Track count on document
        if (audit.getDocumentId() != null) {
            if ("FRONTEND".equalsIgnoreCase(source)) {
                documentRepository.incrementFrontendAccessCount(audit.getDocumentId());
            } else {
                documentRepository.incrementApiAccessCount(audit.getDocumentId());
            }
        }
    }

    public List<AuditLogResponse> getAuditLogsForDocument(Long documentId) {
        return auditRepository.findByDocumentId(documentId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public List<AuditLogResponse> getAllAuditLogs(int limit) {
        int clamped = SecuritySanitizer.clampLimit(limit, 1, 1000);
        return auditRepository.findAll(clamped).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public void requireDocumentAccess(Long documentId, String ownerEmail, boolean admin) {
        if (ownerEmail == null || documentRepository.findByIdForOwner(documentId, ownerEmail, admin).isEmpty()) {
            throw new SecurityException("You do not have access to this document");
        }
    }

    private AuditLogResponse mapToDto(ExtractionAudit a) {
        return new AuditLogResponse(
                a.getId(),
                a.getDocumentId(),
                a.getAction(),
                a.getSource(),
                a.getStatus(),
                a.getIpAddress(),
                a.getUserAgent(),
                a.getDetails(),
                a.getCreatedAt()
        );
    }
}

