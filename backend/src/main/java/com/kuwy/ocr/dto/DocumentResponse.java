package com.kuwy.ocr.dto;

import com.kuwy.ocr.model.DocumentType;
import java.time.LocalDateTime;

public class DocumentResponse {
    private Long id;
    private String uniqueId;
    private String originalFileName;
    private String fileType;
    private DocumentType documentType = DocumentType.OTHERS;
    private Long fileSize;
    private String status;
    private String language;
    private String errorMessage;
    private Integer extractionCount;
    private Integer apiAccessCount;
    private Integer frontendAccessCount;
    private Long processingTimeMs;
    private String processingDuration;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public DocumentResponse() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getUniqueId() {
        return uniqueId;
    }

    public void setUniqueId(String uniqueId) {
        this.uniqueId = uniqueId;
    }

    public String getOriginalFileName() {
        return originalFileName;
    }

    public void setOriginalFileName(String originalFileName) {
        this.originalFileName = originalFileName;
    }

    public String getFileType() {
        return fileType;
    }

    public void setFileType(String fileType) {
        this.fileType = fileType;
    }

    public DocumentType getDocumentType() {
        return documentType;
    }

    public void setDocumentType(DocumentType documentType) {
        this.documentType = documentType;
    }

    public Long getFileSize() {
        return fileSize;
    }

    public void setFileSize(Long fileSize) {
        this.fileSize = fileSize;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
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

    public Integer getApiAccessCount() {
        return apiAccessCount;
    }

    public void setApiAccessCount(Integer apiAccessCount) {
        this.apiAccessCount = apiAccessCount;
    }

    public Integer getFrontendAccessCount() {
        return frontendAccessCount;
    }

    public void setFrontendAccessCount(Integer frontendAccessCount) {
        this.frontendAccessCount = frontendAccessCount;
    }

    public Long getProcessingTimeMs() {
        return processingTimeMs;
    }

    public void setProcessingTimeMs(Long processingTimeMs) {
        this.processingTimeMs = processingTimeMs;
    }

    public String getProcessingDuration() {
        return processingDuration;
    }

    public void setProcessingDuration(String processingDuration) {
        this.processingDuration = processingDuration;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}

