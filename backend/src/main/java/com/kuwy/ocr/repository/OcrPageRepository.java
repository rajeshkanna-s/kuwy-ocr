package com.kuwy.ocr.repository;

import com.kuwy.ocr.model.OcrPage;
import org.springframework.jdbc.core.BatchPreparedStatementSetter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.List;

@Repository
public class OcrPageRepository {

    private final JdbcTemplate jdbcTemplate;

    public OcrPageRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    private final RowMapper<OcrPage> rowMapper = (rs, rowNum) -> {
        OcrPage page = new OcrPage();
        page.setId(rs.getLong("id"));
        page.setOcrResultId(rs.getLong("ocr_result_id"));
        page.setPageNumber(rs.getInt("page_number"));
        page.setPageText(rs.getString("page_text"));
        page.setConfidence(rs.getObject("confidence", Double.class));
        page.setBlocksJson(rs.getString("blocks_json"));

        Timestamp createdAt = rs.getTimestamp("created_at");
        if (createdAt != null) {
            page.setCreatedAt(createdAt.toLocalDateTime());
        }
        return page;
    };

    public void saveAll(List<OcrPage> pages) {
        if (pages == null || pages.isEmpty()) {
            return;
        }

        String sql = """
            INSERT INTO ocr_pages (ocr_result_id, page_number, page_text, confidence, blocks_json)
            VALUES (?, ?, ?, ?, ?)
        """;

        jdbcTemplate.batchUpdate(sql, new BatchPreparedStatementSetter() {
            @Override
            public void setValues(PreparedStatement ps, int i) throws SQLException {
                OcrPage page = pages.get(i);
                ps.setLong(1, page.getOcrResultId());
                ps.setInt(2, page.getPageNumber());
                ps.setString(3, page.getPageText());
                if (page.getConfidence() != null) {
                    ps.setDouble(4, page.getConfidence());
                } else {
                    ps.setNull(4, Types.DOUBLE);
                }
                ps.setString(5, page.getBlocksJson());
            }

            @Override
            public int getBatchSize() {
                return pages.size();
            }
        });
    }

    public List<OcrPage> findByOcrResultId(Long ocrResultId) {
        String sql = "SELECT * FROM ocr_pages WHERE ocr_result_id = ? ORDER BY page_number ASC";
        return jdbcTemplate.query(sql, rowMapper, ocrResultId);
    }
}

