package com.kuwy.ocr.pdf.repository;

import com.kuwy.ocr.pdf.model.PdfJob;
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
public class PdfJobRepository {

    private final JdbcTemplate jdbcTemplate;

    public PdfJobRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private final RowMapper<PdfJob> rowMapper = (rs, rowNum) -> PdfJob.builder()
            .id(rs.getLong("id"))
            .jobUuid(rs.getString("job_uuid"))
            .toolName(rs.getString("tool_name"))
            .status(rs.getString("status"))
            .progress(rs.getInt("progress"))
            .source(rs.getString("source"))
            .inputFileCount(rs.getInt("input_file_count"))
            .outputFileName(rs.getString("output_file_name"))
            .outputFilePath(rs.getString("output_file_path"))
            .outputFileSize(rs.getLong("output_file_size"))
            .processingTimeMs(rs.getLong("processing_time_ms"))
            .parametersJson(rs.getString("parameters_json"))
            .errorMessage(rs.getString("error_message"))
            .createdAt(rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toLocalDateTime() : null)
            .completedAt(rs.getTimestamp("completed_at") != null ? rs.getTimestamp("completed_at").toLocalDateTime() : null)
            .build();

    public PdfJob save(PdfJob job) {
        String sql = "INSERT INTO pdf_jobs (job_uuid, tool_name, status, progress, source, input_file_count, " +
                "output_file_name, output_file_path, output_file_size, processing_time_ms, parameters_json, error_message, created_at) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, job.getJobUuid());
            ps.setString(2, job.getToolName());
            ps.setString(3, job.getStatus());
            ps.setInt(4, job.getProgress());
            ps.setString(5, job.getSource());
            ps.setInt(6, job.getInputFileCount());
            ps.setString(7, job.getOutputFileName());
            ps.setString(8, job.getOutputFilePath());
            ps.setLong(9, job.getOutputFileSize());
            ps.setLong(10, job.getProcessingTimeMs());
            ps.setString(11, job.getParametersJson());
            ps.setString(12, job.getErrorMessage());
            ps.setTimestamp(13, job.getCreatedAt() != null ? Timestamp.valueOf(job.getCreatedAt()) : new Timestamp(System.currentTimeMillis()));
            return ps;
        }, keyHolder);

        if (keyHolder.getKey() != null) {
            job.setId(keyHolder.getKey().longValue());
        }
        return job;
    }

    public void updateProgress(String jobUuid, int progress, String status) {
        String sql = "UPDATE pdf_jobs SET progress = ?, status = ? WHERE job_uuid = ?";
        jdbcTemplate.update(sql, progress, status, jobUuid);
    }

    public void markCompleted(String jobUuid, String outputFileName, String outputFilePath, long outputFileSize, long processingTimeMs) {
        String sql = "UPDATE pdf_jobs SET status = 'COMPLETED', progress = 100, output_file_name = ?, " +
                "output_file_path = ?, output_file_size = ?, processing_time_ms = ?, completed_at = CURRENT_TIMESTAMP WHERE job_uuid = ?";
        jdbcTemplate.update(sql, outputFileName, outputFilePath, outputFileSize, processingTimeMs, jobUuid);
    }

    public void markFailed(String jobUuid, String errorMessage, long processingTimeMs) {
        String sql = "UPDATE pdf_jobs SET status = 'FAILED', progress = 0, error_message = ?, " +
                "processing_time_ms = ?, completed_at = CURRENT_TIMESTAMP WHERE job_uuid = ?";
        jdbcTemplate.update(sql, errorMessage, processingTimeMs, jobUuid);
    }

    public Optional<PdfJob> findByUuid(String jobUuid) {
        String sql = "SELECT * FROM pdf_jobs WHERE job_uuid = ?";
        List<PdfJob> results = jdbcTemplate.query(sql, rowMapper, jobUuid);
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    public List<PdfJob> findRecentJobs(int limit) {
        String sql = "SELECT * FROM pdf_jobs ORDER BY created_at DESC LIMIT ?";
        return jdbcTemplate.query(sql, rowMapper, limit);
    }
}

