package com.kuwy.ocr.pdf.repository;

import com.kuwy.ocr.pdf.model.PdfJobFile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.List;

@Repository
public class PdfJobFileRepository {

    private final JdbcTemplate jdbcTemplate;

    public PdfJobFileRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private final RowMapper<PdfJobFile> rowMapper = (rs, rowNum) -> PdfJobFile.builder()
            .id(rs.getLong("id"))
            .jobId(rs.getLong("job_id"))
            .fileRole(rs.getString("file_role"))
            .originalName(rs.getString("original_name"))
            .storedPath(rs.getString("stored_path"))
            .fileSize(rs.getLong("file_size"))
            .mimeType(rs.getString("mime_type"))
            .sortOrder(rs.getInt("sort_order"))
            .createdAt(rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toLocalDateTime() : null)
            .build();

    public PdfJobFile save(PdfJobFile file) {
        String sql = "INSERT INTO pdf_job_files (job_id, file_role, original_name, stored_path, file_size, mime_type, sort_order, created_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)";

        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, file.getJobId());
            ps.setString(2, file.getFileRole());
            ps.setString(3, file.getOriginalName());
            ps.setString(4, file.getStoredPath());
            ps.setLong(5, file.getFileSize());
            ps.setString(6, file.getMimeType());
            ps.setInt(7, file.getSortOrder());
            ps.setTimestamp(8, file.getCreatedAt() != null ? Timestamp.valueOf(file.getCreatedAt()) : new Timestamp(System.currentTimeMillis()));
            return ps;
        }, keyHolder);

        if (keyHolder.getKey() != null) {
            file.setId(keyHolder.getKey().longValue());
        }
        return file;
    }

    public List<PdfJobFile> findByJobId(Long jobId) {
        String sql = "SELECT * FROM pdf_job_files WHERE job_id = ? ORDER BY sort_order ASC, id ASC";
        return jdbcTemplate.query(sql, rowMapper, jobId);
    }

    public long sumInputSizeByJobId(Long jobId) {
        if (jobId == null) return 0L;
        Long total = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(file_size), 0) FROM pdf_job_files WHERE job_id = ? AND file_role = 'INPUT'",
                Long.class,
                jobId
        );
        return total != null ? total : 0L;
    }
}

