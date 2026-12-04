package com.kuwy.ocr.repository;

import com.kuwy.ocr.model.Document;
import com.kuwy.ocr.model.DocumentStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class DocumentRepository {

    private final JdbcTemplate jdbcTemplate;

    public DocumentRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private final RowMapper<Document> rowMapper = (rs, rowNum) -> {
        Document doc = new Document();
        doc.setId(rs.getLong("id"));
        try {
            doc.setUniqueId(rs.getString("unique_id"));
        } catch (Exception ignored) {
        }
        doc.setOriginalFileName(rs.getString("original_file_name"));
        doc.setStoredFileName(rs.getString("stored_file_name"));
        doc.setFileType(rs.getString("file_type"));
        String dt = rs.getString("document_type");
        doc.setDocumentType(dt != null ? com.kuwy.ocr.model.DocumentType.fromString(dt) : com.kuwy.ocr.model.DocumentType.OTHERS);
        doc.setFileSize(rs.getLong("file_size"));
        doc.setStoragePath(rs.getString("storage_path"));
        doc.setStatus(DocumentStatus.valueOf(rs.getString("status")));
        doc.setLanguage(rs.getString("language"));
        doc.setOwnerEmail(rs.getString("owner_email"));
        try {
            doc.setWebhookUrl(rs.getString("webhook_url"));
        } catch (Exception ignored) {
        }
        doc.setErrorMessage(rs.getString("error_message"));
        doc.setExtractionCount(rs.getInt("extraction_count"));
        doc.setApiAccessCount(rs.getInt("api_access_count"));
        doc.setFrontendAccessCount(rs.getInt("frontend_access_count"));

        Timestamp createdAt = rs.getTimestamp("created_at");
        if (createdAt != null) {
            doc.setCreatedAt(createdAt.toLocalDateTime());
        }
        Timestamp updatedAt = rs.getTimestamp("updated_at");
        if (updatedAt != null) {
            doc.setUpdatedAt(updatedAt.toLocalDateTime());
        }
        return doc;
    };

    public Document save(Document doc) {
        if (doc.getUniqueId() == null || doc.getUniqueId().isBlank()) {
            doc.setUniqueId(UUID.randomUUID().toString());
        }
        String sql = """
            INSERT INTO documents (unique_id, original_file_name, stored_file_name, file_type, document_type, file_size,
                                   storage_path, status, language, owner_email, error_message, extraction_count,
                                   api_access_count, frontend_access_count)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, doc.getUniqueId());
            ps.setString(2, doc.getOriginalFileName());
            ps.setString(3, doc.getStoredFileName());
            ps.setString(4, doc.getFileType());
            ps.setString(5, doc.getDocumentType() != null ? doc.getDocumentType().name() : com.kuwy.ocr.model.DocumentType.OTHERS.name());
            ps.setLong(6, doc.getFileSize());
            ps.setString(7, doc.getStoragePath());
            ps.setString(8, doc.getStatus() != null ? doc.getStatus().name() : DocumentStatus.UPLOADED.name());
            ps.setString(9, doc.getLanguage() != null ? doc.getLanguage() : "eng");
            ps.setString(10, doc.getOwnerEmail());
            ps.setString(11, doc.getErrorMessage());
            ps.setInt(12, doc.getExtractionCount() != null ? doc.getExtractionCount() : 0);
            ps.setInt(13, doc.getApiAccessCount() != null ? doc.getApiAccessCount() : 0);
            ps.setInt(14, doc.getFrontendAccessCount() != null ? doc.getFrontendAccessCount() : 0);
            return ps;
        }, keyHolder);

        Number key = keyHolder.getKey();
        if (key != null) {
            doc.setId(key.longValue());
            if (doc.getWebhookUrl() != null && !doc.getWebhookUrl().isBlank()) {
                try {
                    jdbcTemplate.update("UPDATE documents SET webhook_url = ? WHERE id = ?", doc.getWebhookUrl().trim(), doc.getId());
                } catch (Exception ignored) {
                }
            }
        }
        return doc;
    }

    public void updateStatus(Long id, DocumentStatus status, String errorMessage) {
        String sql = "UPDATE documents SET status = ?, error_message = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, status.name(), errorMessage, id);
    }

    public void updateStoragePath(Long id, String storagePath) {
        String sql = "UPDATE documents SET storage_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, storagePath, id);
    }

    public void updateDocumentType(Long id, com.kuwy.ocr.model.DocumentType documentType) {
        if (documentType == null) return;
        String sql = "UPDATE documents SET document_type = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, documentType.name(), id);
    }

    public void incrementExtractionCount(Long id) {
        String sql = "UPDATE documents SET extraction_count = extraction_count + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, id);
    }

    public void incrementApiAccessCount(Long id) {
        String sql = "UPDATE documents SET api_access_count = api_access_count + 1 WHERE id = ?";
        jdbcTemplate.update(sql, id);
    }

    public void incrementFrontendAccessCount(Long id) {
        String sql = "UPDATE documents SET frontend_access_count = frontend_access_count + 1 WHERE id = ?";
        jdbcTemplate.update(sql, id);
    }

    public Optional<Document> findById(Long id) {
        String sql = "SELECT * FROM documents WHERE id = ?";
        List<Document> list = jdbcTemplate.query(sql, rowMapper, id);
        return list.isEmpty() ? Optional.empty() : Optional.of(list.get(0));
    }

    public Optional<Document> findByIdForOwner(Long id, String ownerEmail, boolean admin) {
        if (admin) return findById(id);
        String sql = "SELECT * FROM documents WHERE id = ? AND owner_email = ?";
        List<Document> list = jdbcTemplate.query(sql, rowMapper, id, ownerEmail);
        return list.isEmpty() ? Optional.empty() : Optional.of(list.get(0));
    }

    public Optional<Document> findByUniqueId(String uniqueId) {
        String sql = "SELECT * FROM documents WHERE unique_id = ?";
        List<Document> list = jdbcTemplate.query(sql, rowMapper, uniqueId);
        return list.isEmpty() ? Optional.empty() : Optional.of(list.get(0));
    }

    public Optional<Document> findByUniqueIdForOwner(String uniqueId, String ownerEmail, boolean admin) {
        if (admin) return findByUniqueId(uniqueId);
        String sql = "SELECT * FROM documents WHERE unique_id = ? AND owner_email = ?";
        List<Document> list = jdbcTemplate.query(sql, rowMapper, uniqueId, ownerEmail);
        return list.isEmpty() ? Optional.empty() : Optional.of(list.get(0));
    }

    public List<Document> findAll() {
        String sql = "SELECT * FROM documents ORDER BY created_at DESC";
        return jdbcTemplate.query(sql, rowMapper);
    }

    public List<Document> search(String query, String documentType, String status) {
        StringBuilder sql = new StringBuilder("""
            SELECT DISTINCT d.* FROM documents d
            LEFT JOIN ocr_results r ON d.id = r.document_id
            WHERE 1=1
        """);
        java.util.List<Object> params = new java.util.ArrayList<>();

        if (query != null && !query.isBlank()) {
            sql.append(" AND (d.original_file_name LIKE ? ESCAPE '!' OR d.unique_id LIKE ? ESCAPE '!' OR r.full_text LIKE ? ESCAPE '!' OR r.extracted_fields_json LIKE ? ESCAPE '!')");
            String q = toLikePattern(query);
            params.add(q);
            params.add(q);
            params.add(q);
            params.add(q);
        }

        if (documentType != null && !documentType.isBlank() && !"ALL".equalsIgnoreCase(documentType)) {
            sql.append(" AND d.document_type = ?");
            params.add(documentType.toUpperCase());
        }
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            sql.append(" AND d.status = ?");
            params.add(status.toUpperCase());
        }
        sql.append(" ORDER BY d.created_at DESC");

        return jdbcTemplate.query(sql.toString(), rowMapper, params.toArray());
    }

    public List<Document> searchForOwner(String query, String documentType, String status, String ownerEmail, boolean admin) {
        if (admin) return search(query, documentType, status);
        StringBuilder sql = new StringBuilder("""
            SELECT DISTINCT d.* FROM documents d
            LEFT JOIN ocr_results r ON d.id = r.document_id
            WHERE d.owner_email = ?
        """);
        java.util.List<Object> params = new java.util.ArrayList<>();
        params.add(ownerEmail);
        if (query != null && !query.isBlank()) {
            sql.append(" AND (d.original_file_name LIKE ? ESCAPE '!' OR d.unique_id LIKE ? ESCAPE '!' OR r.full_text LIKE ? ESCAPE '!' OR r.extracted_fields_json LIKE ? ESCAPE '!')");
            String q = toLikePattern(query);
            params.add(q);
            params.add(q);
            params.add(q);
            params.add(q);
        }
        if (documentType != null && !documentType.isBlank() && !"ALL".equalsIgnoreCase(documentType)) {
            sql.append(" AND d.document_type = ?");
            params.add(documentType.toUpperCase());
        }
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            sql.append(" AND d.status = ?");
            params.add(status.toUpperCase());
        }
        sql.append(" ORDER BY d.created_at DESC");
        return jdbcTemplate.query(sql.toString(), rowMapper, params.toArray());
    }

    public boolean deleteById(Long id) {
        String sql = "DELETE FROM documents WHERE id = ?";
        return jdbcTemplate.update(sql, id) > 0;
    }

    public boolean deleteByIdForOwner(Long id, String ownerEmail, boolean admin) {
        if (admin) return deleteById(id);
        return jdbcTemplate.update("DELETE FROM documents WHERE id = ? AND owner_email = ?", id, ownerEmail) > 0;
    }

    private static String toLikePattern(String rawQuery) {
        String escaped = rawQuery.trim()
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
        return "%" + escaped + "%";
    }
}

