package com.kuwy.ocr.repository;

import com.kuwy.ocr.model.OcrResult;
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

@Repository
public class OcrResultRepository {

    private final JdbcTemplate jdbcTemplate;

    public OcrResultRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private final RowMapper<OcrResult> rowMapper = (rs, rowNum) -> {
        OcrResult result = new OcrResult();
        result.setId(rs.getLong("id"));
        result.setDocumentId(rs.getLong("document_id"));
        result.setFullText(rs.getString("full_text"));
        result.setResultJson(rs.getString("result_json"));
        result.setTotalPages(rs.getInt("total_pages"));
        result.setAverageConfidence(rs.getObject("average_confidence", Double.class));
        result.setRequiresReview(rs.getBoolean("requires_review"));
        result.setWarningsJson(rs.getString("warnings_json"));
        result.setExtractedFieldsJson(rs.getString("extracted_fields_json"));
        result.setProcessingTimeMs(rs.getLong("processing_time_ms"));

        Timestamp createdAt = rs.getTimestamp("created_at");
        if (createdAt != null) {
            result.setCreatedAt(createdAt.toLocalDateTime());
        }
        return result;
    };

    public OcrResult save(OcrResult result) {
        // First delete any previous result for this document if re-extracting
        deleteByDocumentId(result.getDocumentId());

        String sql = """
            INSERT INTO ocr_results (document_id, full_text, result_json, total_pages,
                                    average_confidence, requires_review, warnings_json, extracted_fields_json, processing_time_ms)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, result.getDocumentId());
            ps.setString(2, result.getFullText());
            ps.setString(3, result.getResultJson());
            ps.setInt(4, result.getTotalPages() != null ? result.getTotalPages() : 1);
            if (result.getAverageConfidence() != null) {
                ps.setDouble(5, result.getAverageConfidence());
            } else {
                ps.setNull(5, java.sql.Types.DOUBLE);
            }
            ps.setBoolean(6, result.getRequiresReview() != null && result.getRequiresReview());
            ps.setString(7, result.getWarningsJson());
            ps.setString(8, result.getExtractedFieldsJson());
            ps.setLong(9, result.getProcessingTimeMs() != null ? result.getProcessingTimeMs() : 0L);
            return ps;
        }, keyHolder);

        Number key = keyHolder.getKey();
        if (key != null) {
            result.setId(key.longValue());
        }
        return result;
    }

    public Optional<OcrResult> findByDocumentId(Long documentId) {
        String sql = "SELECT * FROM ocr_results WHERE document_id = ? ORDER BY created_at DESC LIMIT 1";
        List<OcrResult> list = jdbcTemplate.query(sql, rowMapper, documentId);
        return list.isEmpty() ? Optional.empty() : Optional.of(list.get(0));
    }

    public java.util.Map<Long, Long> findAllProcessingTimes() {
        String sql = "SELECT document_id, processing_time_ms FROM ocr_results";
        java.util.Map<Long, Long> map = new java.util.HashMap<>();
        jdbcTemplate.query(sql, (rs) -> {
            long docId = rs.getLong("document_id");
            long timeMs = rs.getLong("processing_time_ms");
            map.put(docId, timeMs);
        });
        return map;
    }

    public void updateExtractedFields(Long documentId, String extractedFieldsJson, String updatedResultJson) {
        String sql = "UPDATE ocr_results SET extracted_fields_json = ?, result_json = ?, requires_review = false WHERE document_id = ?";
        jdbcTemplate.update(sql, extractedFieldsJson, updatedResultJson, documentId);
    }

    public void deleteByDocumentId(Long documentId) {
        String sql = "DELETE FROM ocr_results WHERE document_id = ?";
        jdbcTemplate.update(sql, documentId);
    }
}

