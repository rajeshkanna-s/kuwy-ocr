package com.kuwy.ocr.controller;

import com.kuwy.ocr.dto.AuditLogResponse;
import com.kuwy.ocr.security.SecuritySanitizer;
import com.kuwy.ocr.service.AuditService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import jakarta.servlet.http.HttpServletRequest;

import java.util.List;

@RestController
@RequestMapping("/api/audit")
@Tag(name = "Audit and Usage Controller", description = "Endpoints to review extraction attempts, API vs frontend usage counts, and history")
public class AuditController {

    private final AuditService auditService;

    public AuditController(AuditService auditService) {
        this.auditService = auditService;
    }

    @GetMapping
    @Operation(summary = "Get global audit log history across API and frontend")
    public ResponseEntity<List<AuditLogResponse>> getAuditLogs(
            @RequestParam(value = "limit", defaultValue = "50") int limit,
            HttpServletRequest request) {
        requireAdmin(request);
        return ResponseEntity.ok(auditService.getAllAuditLogs(SecuritySanitizer.clampLimit(limit, 1, 1000)));
    }

    @GetMapping("/document/{documentId}")
    @Operation(summary = "Get audit logs and extraction attempts for a specific document")
    public ResponseEntity<List<AuditLogResponse>> getDocumentAuditLogs(
            @PathVariable("documentId") Long documentId,
            HttpServletRequest request) {
        requireAdmin(request);
        Object email = request.getAttribute("AUTHENTICATED_USER_EMAIL");
        auditService.requireDocumentAccess(documentId, email != null ? email.toString() : null, true);
        return ResponseEntity.ok(auditService.getAuditLogsForDocument(documentId));
    }

    private void requireAdmin(HttpServletRequest request) {
        if (!"ROLE_ADMIN".equals(request.getAttribute("AUTHENTICATED_USER_ROLE"))) {
            throw new SecurityException("Administrator access is required");
        }
    }
}

