package com.kuwy.ocr.repository;

import com.kuwy.ocr.model.ExtractionAudit;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.List;

@Repository
public class AuditRepository {

    private final JdbcTemplate jdbcTemplate;

    public AuditRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private final RowMapper<ExtractionAudit> rowMapper = (rs, rowNum) -> {
        ExtractionAudit audit = new ExtractionAudit();
        audit.setId(rs.getLong("id"));
        audit.setDocumentId(rs.getObject("document_id", Long.class));
        audit.setAction(rs.getString("action"));
        audit.setSource(rs.getString("source"));
        audit.setStatus(rs.getString("status"));
        audit.setIpAddress(rs.getString("ip_address"));
        audit.setUserAgent(rs.getString("user_agent"));
        audit.setDetails(rs.getString("details"));

        Timestamp createdAt = rs.getTimestamp("created_at");
        if (createdAt != null) {
            audit.setCreatedAt(createdAt.toLocalDateTime());
        }
        return audit;
    };

    public ExtractionAudit save(ExtractionAudit audit) {
        String sql = """
            INSERT INTO extraction_audit (document_id, action, source, status, ip_address, user_agent, details)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """;
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            if (audit.getDocumentId() != null) {
                ps.setLong(1, audit.getDocumentId());
            } else {
                ps.setNull(1, Types.BIGINT);
            }
            ps.setString(2, audit.getAction());
            ps.setString(3, audit.getSource() != null ? audit.getSource() : "API");
            ps.setString(4, audit.getStatus());
            ps.setString(5, audit.getIpAddress());
            ps.setString(6, audit.getUserAgent());
            ps.setString(7, audit.getDetails());
            return ps;
        }, keyHolder);

        Number key = keyHolder.getKey();
        if (key != null) {
            audit.setId(key.longValue());
        }
        return audit;
    }

    public List<ExtractionAudit> findByDocumentId(Long documentId) {
        String sql = "SELECT * FROM extraction_audit WHERE document_id = ? ORDER BY created_at DESC";
        return jdbcTemplate.query(sql, rowMapper, documentId);
    }

    public List<ExtractionAudit> findAll(int limit) {
        String sql = "SELECT * FROM extraction_audit ORDER BY created_at DESC LIMIT ?";
        return jdbcTemplate.query(sql, rowMapper, limit);
    }
}

