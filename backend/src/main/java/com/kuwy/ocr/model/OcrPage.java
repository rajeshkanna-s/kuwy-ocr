package com.kuwy.ocr.model;

import java.time.LocalDateTime;

public class OcrPage {
    private Long id;
    private Long ocrResultId;
    private Integer pageNumber;
    private String pageText;
    private Double confidence;
    private String blocksJson;
    private LocalDateTime createdAt;

    public OcrPage() {
    }

    public OcrPage(Long id, Long ocrResultId, Integer pageNumber, String pageText,
                   Double confidence, String blocksJson, LocalDateTime createdAt) {
        this.id = id;
        this.ocrResultId = ocrResultId;
        this.pageNumber = pageNumber;
        this.pageText = pageText;
        this.confidence = confidence;
        this.blocksJson = blocksJson;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getOcrResultId() {
        return ocrResultId;
    }

    public void setOcrResultId(Long ocrResultId) {
        this.ocrResultId = ocrResultId;
    }

    public Integer getPageNumber() {
        return pageNumber;
    }

    public void setPageNumber(Integer pageNumber) {
        this.pageNumber = pageNumber;
    }

    public String getPageText() {
        return pageText;
    }

    public void setPageText(String pageText) {
        this.pageText = pageText;
    }

    public Double getConfidence() {
        return confidence;
    }

    public void setConfidence(Double confidence) {
        this.confidence = confidence;
    }

    public String getBlocksJson() {
        return blocksJson;
    }

    public void setBlocksJson(String blocksJson) {
        this.blocksJson = blocksJson;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}

