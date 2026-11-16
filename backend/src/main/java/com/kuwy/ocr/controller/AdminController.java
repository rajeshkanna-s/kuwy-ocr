package com.kuwy.ocr.controller;

import com.kuwy.ocr.auth.dto.UserDto;
import com.kuwy.ocr.auth.model.User;
import com.kuwy.ocr.auth.repository.UserRepository;
import com.kuwy.ocr.auth.repository.UserTokenRepository;
import com.kuwy.ocr.auth.service.ApiKeyService;
import com.kuwy.ocr.auth.service.EmailNotificationService;
import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.pdf.service.TempStorageCleanupTask;
import com.kuwy.ocr.service.AuditService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Enterprise Governance, API Keys & Admin Analytics", description = "Admin user/session management, M2M API keys, DPDP retention purge, and OCR/PDF metrics")
public class AdminController {

    private final UserRepository userRepository;
    private final UserTokenRepository tokenRepository;
    private final ApiKeyService apiKeyService;
    private final EmailNotificationService emailNotificationService;
    private final TempStorageCleanupTask cleanupTask;
    private final OcrProperties ocrProperties;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;

    @Value("${app.retention.days:30}")
    private int defaultRetentionDays;

    public AdminController(UserRepository userRepository,
                           UserTokenRepository tokenRepository,
                           ApiKeyService apiKeyService,
                           EmailNotificationService emailNotificationService,
                           TempStorageCleanupTask cleanupTask,
                           OcrProperties ocrProperties,
                           AuditService auditService,
                           JdbcTemplate jdbcTemplate) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.apiKeyService = apiKeyService;
        this.emailNotificationService = emailNotificationService;
        this.cleanupTask = cleanupTask;
        this.ocrProperties = ocrProperties;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
    }

    private void requireAdmin(HttpServletRequest request) {
        if (!"ROLE_ADMIN".equals(request.getAttribute("AUTHENTICATED_USER_ROLE"))) {
            throw new SecurityException("Administrator access is required");
        }
    }

    private String authenticatedEmail(HttpServletRequest request) {
        Object email = request.getAttribute("AUTHENTICATED_USER_EMAIL");
        if (email == null || email.toString().isBlank()) {
            throw new SecurityException("Authenticated user is required");
        }
        return email.toString();
    }

    // =========================================================================
    // 1. Admin User & Session Management (/api/v1/admin/users)
    // =========================================================================

    @GetMapping("/admin/users")
    @Operation(summary = "List all @kuwy.in user accounts and active JWT session counts (Admin only)")
    public ResponseEntity<List<UserDto>> listAllUsers(HttpServletRequest request) {
        requireAdmin(request);
        List<User> users = userRepository.findAll();
        List<UserDto> dtos = new ArrayList<>();
        for (User u : users) {
            EmailNotificationService.OutboxRecord outbox = emailNotificationService.getLatestOutboxRecord(u.getEmail());
            int activeCount = tokenRepository.countActiveTokensForUser(u.getId());
            dtos.add(UserDto.builder()
                    .id(u.getId())
                    .name(u.getName())
                    .email(u.getEmail())
                    .mobile(u.getMobile())
                    .role(u.getRole())
                    .isActive(u.getIsActive())
                    .emailVerified(u.getEmailVerified() != null ? u.getEmailVerified() : true)
                    .activeSessionCount(activeCount)
                    .activeSessions(activeCount)
                    .otpDeliveryHint(outbox != null ? (outbox.purpose() + " OTP: " + outbox.code()) : null)
                    .devOtpHint(outbox != null ? outbox.code() : null)
                    .createdAt(u.getCreatedAt())
                    .build());
        }
        return ResponseEntity.ok(dtos);
    }

    @PutMapping("/admin/users/{id}/status")
    @Operation(summary = "Activate or deactivate a @kuwy.in user account (Admin only)")
    public ResponseEntity<Map<String, Object>> toggleUserStatus(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        requireAdmin(request);
        User target = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + id));
        String adminEmail = authenticatedEmail(request);
        Object rawFlag = body.containsKey("active") ? body.get("active") : body.get("isActive");
        boolean nextActive = Boolean.TRUE.equals(rawFlag);
        if (!nextActive && target.getEmail().equalsIgnoreCase(adminEmail)) {
            throw new IllegalArgumentException("You cannot deactivate your own active administrator account");
        }
        userRepository.updateActiveStatus(id, nextActive);
        int revoked = 0;
        if (!nextActive) {
            revoked = tokenRepository.revokeAllTokensForUser(id);
        }
        auditService.logEvent(null, "ADMIN_USER_STATUS_CHANGED", "FRONTEND", "SUCCESS",
                "Set user " + target.getEmail() + " isActive=" + nextActive + " (revoked " + revoked + " sessions)", request);
        return ResponseEntity.ok(Map.of(
                "updated", true,
                "userId", id,
                "email", target.getEmail(),
                "isActive", nextActive,
                "revokedSessions", revoked
        ));
    }

    @PutMapping("/admin/users/{id}/role")
    @Operation(summary = "Promote or demote a @kuwy.in user role between ROLE_ADMIN and ROLE_USER (Admin only)")
    public ResponseEntity<Map<String, Object>> updateUserRole(
            @PathVariable("id") Long id,
            @RequestBody Map<String, String> body,
            HttpServletRequest request) {
        requireAdmin(request);
        User target = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + id));
        String newRole = body.getOrDefault("role", "ROLE_USER").trim().toUpperCase();
        if (!"ROLE_ADMIN".equals(newRole) && !"ROLE_USER".equals(newRole)) {
            throw new IllegalArgumentException("Invalid role. Must be ROLE_ADMIN or ROLE_USER");
        }
        String adminEmail = authenticatedEmail(request);
        if (!"ROLE_ADMIN".equals(newRole) && target.getEmail().equalsIgnoreCase(adminEmail)) {
            throw new IllegalArgumentException("You cannot demote your own administrator account");
        }
        userRepository.updateRole(id, newRole);
        auditService.logEvent(null, "ADMIN_USER_ROLE_CHANGED", "FRONTEND", "SUCCESS",
                "Changed role for " + target.getEmail() + " to " + newRole, request);
        return ResponseEntity.ok(Map.of(
                "userId", id,
                "email", target.getEmail(),
                "role", newRole
        ));
    }

    @PostMapping("/admin/users/{id}/revoke-sessions")
    @Operation(summary = "Force-revoke all active JWT sessions for a user in user_tokens (Admin only)")
    public ResponseEntity<Map<String, Object>> revokeUserSessions(
            @PathVariable("id") Long id,
            HttpServletRequest request) {
        requireAdmin(request);
        User target = userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found with ID: " + id));
        int count = tokenRepository.revokeAllTokensForUser(id);
        auditService.logEvent(null, "ADMIN_REVOKE_USER_SESSIONS", "FRONTEND", "SUCCESS",
                "Force-revoked " + count + " session(s) for " + target.getEmail(), request);
        return ResponseEntity.ok(Map.of(
                "userId", id,
                "email", target.getEmail(),
                "revokedSessions", count,
                "revokedCount", count,
                "message", "Force-revoked " + count + " active JWT session(s) for " + target.getEmail()
        ));
    }

    // =========================================================================
    // 2. Machine-to-Machine API Keys (/api/v1/api-keys)
    // =========================================================================

    @GetMapping("/api-keys")
    @Operation(summary = "List scoped Machine-to-Machine API keys")
    public ResponseEntity<List<Map<String, Object>>> listApiKeys(HttpServletRequest request) {
        boolean isAdmin = "ROLE_ADMIN".equals(request.getAttribute("AUTHENTICATED_USER_ROLE"));
        return ResponseEntity.ok(apiKeyService.listApiKeys(authenticatedEmail(request), isAdmin));
    }

    @PostMapping("/api-keys")
    @Operation(summary = "Create a new scoped Machine-to-Machine API key (kwy_live_...)")
    public ResponseEntity<Map<String, Object>> createApiKey(
            @RequestBody Map<String, Object> body,
            HttpServletRequest request) {
        String keyName = body.get("keyName") != null ? body.get("keyName").toString() : "Service Integration Key";
        String scopes = body.get("scopes") != null ? body.get("scopes").toString() : "OCR_WRITE,OCR_READ,PDF_TOOLS";
        Integer expiresInDays = null;
        if (body.get("expiresInDays") instanceof Number n) {
            expiresInDays = n.intValue();
        }
        String email = authenticatedEmail(request);
        String role = request.getAttribute("AUTHENTICATED_USER_ROLE") != null
                ? request.getAttribute("AUTHENTICATED_USER_ROLE").toString()
                : "ROLE_USER";
        Map<String, Object> created = apiKeyService.createApiKey(keyName, scopes, email, role, expiresInDays);
        auditService.logEvent(null, "API_KEY_CREATED", "FRONTEND", "SUCCESS",
                "Created M2M API Key '" + keyName + "' (" + created.get("keyPrefix") + ") for " + email, request);
        return ResponseEntity.ok(created);
    }

    @DeleteMapping("/api-keys/{id}")
    @Operation(summary = "Revoke a Machine-to-Machine API key")
    public ResponseEntity<Map<String, Object>> revokeApiKey(
            @PathVariable("id") Long id,
            HttpServletRequest request) {
        boolean isAdmin = "ROLE_ADMIN".equals(request.getAttribute("AUTHENTICATED_USER_ROLE"));
        boolean ok = apiKeyService.revokeApiKey(id, authenticatedEmail(request), isAdmin);
        auditService.logEvent(null, "API_KEY_REVOKED", "FRONTEND", "SUCCESS",
                "Revoked M2M API Key #" + id, request);
        return ResponseEntity.ok(Map.of("id", id, "revoked", ok));
    }

    // =========================================================================
    // 3. Admin Analytics & DPDP Data Retention (/api/v1/admin/metrics & purge)
    // =========================================================================

    @GetMapping("/admin/metrics")
    @Operation(summary = "Get comprehensive OCR, PDF Suite, Storage, and DPDP Retention metrics (Admin only)")
    public ResponseEntity<Map<String, Object>> getAdminMetrics(HttpServletRequest request) {
        requireAdmin(request);
        Map<String, Object> metrics = new LinkedHashMap<>();

        Integer totalDocs = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM documents", Integer.class);
        Integer completedDocs = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM documents WHERE status = 'COMPLETED'", Integer.class);
        Integer failedDocs = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM documents WHERE status = 'FAILED'", Integer.class);
        Double avgConf = jdbcTemplate.queryForObject("SELECT COALESCE(AVG(average_confidence), 0) FROM ocr_results", Double.class);
        Double avgLatency = jdbcTemplate.queryForObject("SELECT COALESCE(AVG(processing_time_ms), 0) FROM ocr_results WHERE processing_time_ms > 0", Double.class);
        Integer lowConfCount = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM ocr_results WHERE average_confidence < 75.0", Integer.class);
        Integer totalPdfJobs = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM pdf_jobs", Integer.class);
        Integer completedPdfJobs = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM pdf_jobs WHERE status = 'COMPLETED'", Integer.class);
        Integer activeUsers = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM users WHERE is_active = TRUE", Integer.class);
        Integer activeSessions = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM user_tokens WHERE revoked = FALSE AND expires_at > CURRENT_TIMESTAMP", Integer.class);

        List<Map<String, Object>> topPdfTools = jdbcTemplate.query(
                "SELECT tool_name, COUNT(*) AS job_count, COALESCE(AVG(processing_time_ms), 0) AS avg_ms FROM pdf_jobs GROUP BY tool_name ORDER BY job_count DESC LIMIT 8",
                (rs, i) -> Map.of(
                        "toolName", rs.getString("tool_name"),
                        "jobCount", rs.getInt("job_count"),
                        "count", rs.getInt("job_count"),
                        "avgProcessingMs", Math.round(rs.getDouble("avg_ms"))
                )
        );

        List<Map<String, Object>> docsByType = jdbcTemplate.query(
                "SELECT document_type, COUNT(*) AS doc_count FROM documents GROUP BY document_type ORDER BY doc_count DESC",
                (rs, i) -> Map.of(
                        "documentType", rs.getString("document_type"),
                        "count", rs.getInt("doc_count")
                )
        );

        // Calculate disk footprint of upload storage
        long totalStorageBytes = 0;
        int storedFilesCount = 0;
        try {
            Path uploadDir = Paths.get(ocrProperties.getUploadDir()).toAbsolutePath().normalize();
            if (Files.exists(uploadDir)) {
                try (var stream = Files.walk(uploadDir)) {
                    for (Path p : stream.filter(Files::isRegularFile).toList()) {
                        totalStorageBytes += Files.size(p);
                        storedFilesCount++;
                    }
                }
            }
        } catch (Exception ignored) {
        }

        int tDocs = totalDocs != null ? totalDocs : 0;
        int cDocs = completedDocs != null ? completedDocs : 0;
        double successRate = tDocs > 0 ? Math.round((cDocs * 1000.0) / tDocs) / 10.0 : 100.0;
        double roundedConf = avgConf != null ? Math.round(avgConf * 10.0) / 10.0 : 0.0;
        long roundedLatency = avgLatency != null ? Math.round(avgLatency) : 0L;
        String formattedFootprint = totalStorageBytes >= 1024 * 1024
                ? String.format("%.2f MB", totalStorageBytes / (1024.0 * 1024.0))
                : String.format("%.1f KB", totalStorageBytes / 1024.0);

        List<Map<String, Object>> recentOutboxLogs = emailNotificationService.getOutboxHistory().stream()
                .limit(10)
                .map(r -> Map.<String, Object>of(
                        "recipient", r.recipient(),
                        "subject", r.subject(),
                        "otpOrCode", r.code(),
                        "sentAt", r.sentAt().toString(),
                        "deliveredViaSmtp", r.deliveredViaSmtp()
                ))
                .toList();

        metrics.put("totalDocuments", tDocs);
        metrics.put("totalOcrDocuments", tDocs);
        metrics.put("completedDocuments", cDocs);
        metrics.put("failedDocuments", failedDocs != null ? failedDocs : 0);
        metrics.put("ocrSuccessRatePercent", successRate);
        metrics.put("averageConfidencePercent", roundedConf);
        metrics.put("avgOcrConfidence", roundedConf);
        metrics.put("averageProcessingTimeMs", roundedLatency);
        metrics.put("avgOcrLatencyMs", roundedLatency);
        metrics.put("lowConfidenceDocumentCount", lowConfCount != null ? lowConfCount : 0);
        metrics.put("lowConfidenceDocsCount", lowConfCount != null ? lowConfCount : 0);
        metrics.put("totalPdfJobs", totalPdfJobs != null ? totalPdfJobs : 0);
        metrics.put("completedPdfJobs", completedPdfJobs != null ? completedPdfJobs : 0);
        metrics.put("activeUsers", activeUsers != null ? activeUsers : 0);
        metrics.put("activeSessions", activeSessions != null ? activeSessions : 0);
        metrics.put("storageBytes", totalStorageBytes);
        metrics.put("storageFootprintBytes", totalStorageBytes);
        metrics.put("storageFootprintFormatted", formattedFootprint);
        metrics.put("storedFilesCount", storedFilesCount);
        metrics.put("retentionDays", defaultRetentionDays);
        metrics.put("smtpConfigured", emailNotificationService.isSmtpConfigured());
        metrics.put("smtpEnabled", emailNotificationService.isSmtpConfigured());
        metrics.put("recentOutboxLogs", recentOutboxLogs);
        metrics.put("topPdfTools", topPdfTools);
        metrics.put("documentsByType", docsByType);
        return ResponseEntity.ok(metrics);
    }

    @PostMapping("/admin/retention/purge")
    @Operation(summary = "Trigger DPDP Data Retention auto-purge for documents/temp files older than retentionDays (Admin only)")
    public ResponseEntity<Map<String, Object>> triggerRetentionPurge(
            @RequestBody(required = false) Map<String, Object> body,
            HttpServletRequest request) {
        requireAdmin(request);
        int days = defaultRetentionDays;
        if (body != null && body.get("olderThanDays") instanceof Number n) {
            days = Math.max(1, n.intValue());
        }
        Map<String, Object> purgeResult = cleanupTask.purgeExpiredKycFiles(days);
        auditService.logEvent(null, "DPDP_RETENTION_PURGE", "FRONTEND", "SUCCESS",
                "Executed DPDP retention purge (olderThanDays=" + days + ") -> " + purgeResult, request);
        return ResponseEntity.ok(purgeResult);
    }
}
