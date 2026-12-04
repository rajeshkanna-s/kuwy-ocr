package com.kuwy.ocr.model;

import java.time.LocalDateTime;

public class OcrResult {
    private Long id;
    private Long documentId;
    private String uniqueId;
    private String fullText;
    private String resultJson;
    private Integer totalPages = 1;
    private Double averageConfidence;
    private Boolean requiresReview = false;
    private String warningsJson;
    private String extractedFieldsJson;
    private Long processingTimeMs = 0L;
    private LocalDateTime createdAt;

    public OcrResult() {
    }

    public OcrResult(Long id, Long documentId, String fullText, String resultJson, Integer totalPages,
                     Double averageConfidence, Boolean requiresReview, String warningsJson,
                     Long processingTimeMs, LocalDateTime createdAt) {
        this.id = id;
        this.documentId = documentId;
        this.fullText = fullText;
        this.resultJson = resultJson;
        this.totalPages = totalPages;
        this.averageConfidence = averageConfidence;
        this.requiresReview = requiresReview;
        this.warningsJson = warningsJson;
        this.processingTimeMs = processingTimeMs;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getDocumentId() {
        return documentId;
    }

    public void setDocumentId(Long documentId) {
        this.documentId = documentId;
    }

    public String getUniqueId() {
        return uniqueId;
    }

    public void setUniqueId(String uniqueId) {
        this.uniqueId = uniqueId;
    }

    public String getFullText() {
        return fullText;
    }

    public void setFullText(String fullText) {
        this.fullText = fullText;
    }

    public String getResultJson() {
        return resultJson;
    }

    public void setResultJson(String resultJson) {
        this.resultJson = resultJson;
    }

    public Integer getTotalPages() {
        return totalPages;
    }

    public void setTotalPages(Integer totalPages) {
        this.totalPages = totalPages;
    }

    public Double getAverageConfidence() {
        return averageConfidence;
    }

    public void setAverageConfidence(Double averageConfidence) {
        this.averageConfidence = averageConfidence;
    }

    public Boolean getRequiresReview() {
        return requiresReview;
    }

    public void setRequiresReview(Boolean requiresReview) {
        this.requiresReview = requiresReview;
    }

    public String getWarningsJson() {
        return warningsJson;
    }

    public void setWarningsJson(String warningsJson) {
        this.warningsJson = warningsJson;
    }

    public String getExtractedFieldsJson() {
        return extractedFieldsJson;
    }

    public void setExtractedFieldsJson(String extractedFieldsJson) {
        this.extractedFieldsJson = extractedFieldsJson;
    }

    public Long getProcessingTimeMs() {
        return processingTimeMs;
    }

    public void setProcessingTimeMs(Long processingTimeMs) {
        this.processingTimeMs = processingTimeMs;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}

