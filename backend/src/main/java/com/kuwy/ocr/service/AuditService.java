package com.kuwy.ocr.service;

import com.kuwy.ocr.dto.AuditLogResponse;
import com.kuwy.ocr.model.ExtractionAudit;
import com.kuwy.ocr.repository.AuditRepository;
import com.kuwy.ocr.repository.DocumentRepository;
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
            String forwarded = request.getHeader("X-Forwarded-For");
            ipAddress = (forwarded != null && !forwarded.isBlank()) ? forwarded.split(",")[0].trim() : request.getRemoteAddr();
            userAgent = request.getHeader("User-Agent");
            if (userAgent != null && userAgent.length() > 250) {
                userAgent = userAgent.substring(0, 250);
            }
        }

        ExtractionAudit audit = new ExtractionAudit();
        audit.setDocumentId(documentId);
        audit.setAction(action);
        audit.setSource(source != null ? source : "API");
        audit.setStatus(status);
        audit.setIpAddress(ipAddress);
        audit.setUserAgent(userAgent);
        audit.setDetails(details);

        auditRepository.save(audit);

        // Track count on document
        if (documentId != null) {
            if ("FRONTEND".equalsIgnoreCase(source)) {
                documentRepository.incrementFrontendAccessCount(documentId);
            } else {
                documentRepository.incrementApiAccessCount(documentId);
            }
        }
    }

    public List<AuditLogResponse> getAuditLogsForDocument(Long documentId) {
        return auditRepository.findByDocumentId(documentId).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public List<AuditLogResponse> getAllAuditLogs(int limit) {
        return auditRepository.findAll(limit).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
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

