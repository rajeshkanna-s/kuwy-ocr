package com.kuwy.ocr.auth.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class ApiKeyService {

    private final JdbcTemplate jdbcTemplate;
    private final SecureRandom secureRandom = new SecureRandom();

    public ApiKeyService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public record ValidatedApiKey(Long id, String keyName, String ownerEmail, String role, String scopes) {}

    public Map<String, Object> createApiKey(String keyName, String scopes, String ownerEmail, String role, Integer expiresInDays) {
        if (keyName == null || keyName.isBlank()) {
            throw new IllegalArgumentException("API Key name is required");
        }
        byte[] rawBytes = new byte[20];
        secureRandom.nextBytes(rawBytes);
        StringBuilder hex = new StringBuilder();
        for (byte b : rawBytes) {
            hex.append(String.format("%02x", b));
        }
        String rawApiKey = "kwy_live_" + hex;
        String prefix = rawApiKey.substring(0, 17) + "...";
        String keyHash = sha256Hex(rawApiKey);

        byte[] secretBytes = new byte[16];
        secureRandom.nextBytes(secretBytes);
        StringBuilder secretHex = new StringBuilder("whsec_");
        for (byte b : secretBytes) {
            secretHex.append(String.format("%02x", b));
        }
        String webhookSecret = secretHex.toString();

        String cleanScopes = (scopes != null && !scopes.isBlank()) ? scopes.trim() : "OCR_WRITE,OCR_READ,PDF_TOOLS";
        LocalDateTime expiresAt = (expiresInDays != null && expiresInDays > 0)
                ? LocalDateTime.now().plusDays(expiresInDays)
                : null;

        KeyHolder kh = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO api_keys (key_name, key_prefix, key_hash, owner_email, role, scopes, webhook_secret, is_active, usage_count, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, TRUE, 0, ?)",
                    Statement.RETURN_GENERATED_KEYS
            );
            ps.setString(1, keyName.trim());
            ps.setString(2, prefix);
            ps.setString(3, keyHash);
            ps.setString(4, ownerEmail);
            ps.setString(5, role != null ? role : "ROLE_USER");
            ps.setString(6, cleanScopes);
            ps.setString(7, webhookSecret);
            ps.setTimestamp(8, expiresAt != null ? Timestamp.valueOf(expiresAt) : null);
            return ps;
        }, kh);

        Long id = kh.getKey() != null ? kh.getKey().longValue() : null;
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("id", id);
        res.put("keyName", keyName.trim());
        res.put("apiKey", rawApiKey); // Returned once on creation
        res.put("rawApiKey", rawApiKey);
        res.put("keyPrefix", prefix);
        res.put("ownerEmail", ownerEmail);
        res.put("scopes", cleanScopes);
        res.put("webhookSecret", webhookSecret);
        res.put("isActive", true);
        res.put("createdAt", LocalDateTime.now().toString());
        return res;
    }

    public List<Map<String, Object>> listApiKeys(String ownerEmail, boolean isAdmin) {
        String sql = isAdmin
                ? "SELECT id, key_name, key_prefix, owner_email, role, scopes, webhook_secret, is_active, usage_count, last_used_at, expires_at, created_at FROM api_keys ORDER BY created_at DESC"
                : "SELECT id, key_name, key_prefix, owner_email, role, scopes, webhook_secret, is_active, usage_count, last_used_at, expires_at, created_at FROM api_keys WHERE owner_email = ? ORDER BY created_at DESC";
        Object[] args = isAdmin ? new Object[]{} : new Object[]{ownerEmail};

        return jdbcTemplate.query(sql, (rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", rs.getLong("id"));
            m.put("keyName", rs.getString("key_name"));
            m.put("keyPrefix", rs.getString("key_prefix"));
            m.put("ownerEmail", rs.getString("owner_email"));
            m.put("role", rs.getString("role"));
            m.put("scopes", rs.getString("scopes"));
            m.put("webhookSecret", rs.getString("webhook_secret"));
            m.put("isActive", rs.getBoolean("is_active"));
            m.put("usageCount", rs.getLong("usage_count"));
            Timestamp lastUsed = rs.getTimestamp("last_used_at");
            m.put("lastUsedAt", lastUsed != null ? lastUsed.toLocalDateTime().toString() : null);
            Timestamp exp = rs.getTimestamp("expires_at");
            m.put("expiresAt", exp != null ? exp.toLocalDateTime().toString() : null);
            Timestamp created = rs.getTimestamp("created_at");
            m.put("createdAt", created != null ? created.toLocalDateTime().toString() : null);
            return m;
        }, args);
    }

    public boolean revokeApiKey(Long id, String ownerEmail, boolean isAdmin) {
        String sql = isAdmin
                ? "UPDATE api_keys SET is_active = FALSE WHERE id = ?"
                : "UPDATE api_keys SET is_active = FALSE WHERE id = ? AND owner_email = ?";
        int updated = isAdmin
                ? jdbcTemplate.update(sql, id)
                : jdbcTemplate.update(sql, id, ownerEmail);
        return updated > 0;
    }

    public Optional<ValidatedApiKey> validateAndRecordUsage(String rawApiKey) {
        if (rawApiKey == null || !rawApiKey.startsWith("kwy_")) {
            return Optional.empty();
        }
        String hash = sha256Hex(rawApiKey.trim());
        try {
            List<ValidatedApiKey> matches = jdbcTemplate.query(
                    "SELECT id, key_name, owner_email, role, scopes, expires_at FROM api_keys WHERE key_hash = ? AND is_active = TRUE LIMIT 1",
                    (rs, i) -> {
                        Timestamp exp = rs.getTimestamp("expires_at");
                        if (exp != null && exp.toLocalDateTime().isBefore(LocalDateTime.now())) {
                            return null;
                        }
                        return new ValidatedApiKey(
                                rs.getLong("id"),
                                rs.getString("key_name"),
                                rs.getString("owner_email"),
                                rs.getString("role"),
                                rs.getString("scopes")
                        );
                    },
                    hash
            );
            if (matches.isEmpty() || matches.get(0) == null) {
                return Optional.empty();
            }
            ValidatedApiKey valid = matches.get(0);
            jdbcTemplate.update("UPDATE api_keys SET usage_count = usage_count + 1, last_used_at = CURRENT_TIMESTAMP WHERE id = ?", valid.id());
            return Optional.of(valid);
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    public static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
