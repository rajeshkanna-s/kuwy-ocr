package com.kuwy.ocr.model;

import java.time.LocalDateTime;

public class Document {
    private Long id;
    private String uniqueId;
    private String originalFileName;
    private String storedFileName;
    private String fileType;
    private DocumentType documentType = DocumentType.OTHERS;
    private Long fileSize;
    private String storagePath;
    private DocumentStatus status;
    private String language;
    private String ownerEmail;
    private String webhookUrl;
    private String errorMessage;
    private Integer extractionCount = 0;
    private Integer apiAccessCount = 0;
    private Integer frontendAccessCount = 0;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public Document() {
    }

    public Document(Long id, String originalFileName, String storedFileName, String fileType, Long fileSize,
                    String storagePath, DocumentStatus status, String language, String errorMessage,
                    Integer extractionCount, Integer apiAccessCount, Integer frontendAccessCount,
                    LocalDateTime createdAt, LocalDateTime updatedAt) {
        this.id = id;
        this.originalFileName = originalFileName;
        this.storedFileName = storedFileName;
        this.fileType = fileType;
        this.fileSize = fileSize;
        this.storagePath = storagePath;
        this.status = status;
        this.language = language;
        this.errorMessage = errorMessage;
        this.extractionCount = extractionCount;
        this.apiAccessCount = apiAccessCount;
        this.frontendAccessCount = frontendAccessCount;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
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

    public String getStoredFileName() {
        return storedFileName;
    }

    public void setStoredFileName(String storedFileName) {
        this.storedFileName = storedFileName;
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
        this.documentType = documentType != null ? documentType : DocumentType.OTHERS;
    }

    public Long getFileSize() {
        return fileSize;
    }

    public void setFileSize(Long fileSize) {
        this.fileSize = fileSize;
    }

    public String getStoragePath() {
        return storagePath;
    }

    public void setStoragePath(String storagePath) {
        this.storagePath = storagePath;
    }

    public DocumentStatus getStatus() {
        return status;
    }

    public void setStatus(DocumentStatus status) {
        this.status = status;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public String getOwnerEmail() {
        return ownerEmail;
    }

    public void setOwnerEmail(String ownerEmail) {
        this.ownerEmail = ownerEmail;
    }

    public String getWebhookUrl() {
        return webhookUrl;
    }

    public void setWebhookUrl(String webhookUrl) {
        this.webhookUrl = webhookUrl;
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

