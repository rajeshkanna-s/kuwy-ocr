package com.kuwy.ocr.dto;

import java.time.LocalDateTime;

public class DocumentStatusResponse {
    private Long id;
    private String fileName;
    private String status;
    private int progress;
    private String errorMessage;
    private Integer extractionCount;
    private LocalDateTime updatedAt;

    public DocumentStatusResponse() {
    }

    public DocumentStatusResponse(Long id, String fileName, String status, int progress,
                                  String errorMessage, Integer extractionCount, LocalDateTime updatedAt) {
        this.id = id;
        this.fileName = fileName;
        this.status = status;
        this.progress = progress;
        this.errorMessage = errorMessage;
        this.extractionCount = extractionCount;
        this.updatedAt = updatedAt;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getFileName() {
        return fileName;
    }

    public void setFileName(String fileName) {
        this.fileName = fileName;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public int getProgress() {
        return progress;
    }

    public void setProgress(int progress) {
        this.progress = progress;
    }

    public String getErrorMessage() {
        return errorMessage;
    }

    public void setErrorMessage(String errorMessage) {
        this.errorMessage = errorMessage;
    }

    public Integer getExtractionCount() {
        return extractionCount;
    }

    public void setExtractionCount(Integer extractionCount) {
        this.extractionCount = extractionCount;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}

