package com.kuwy.ocr.dto;

import com.kuwy.ocr.model.DocumentType;
import java.time.LocalDateTime;

public class DocumentUploadResponse {
    private Long id;
    private String fileName;
    private String fileType;
    private DocumentType documentType;
    private Long fileSize;
    private String status;
    private String message;
    private LocalDateTime createdAt;

    public DocumentUploadResponse() {
    }

    public DocumentUploadResponse(Long id, String fileName, String fileType, DocumentType documentType, Long fileSize,
                                  String status, String message, LocalDateTime createdAt) {
        this.id = id;
        this.fileName = fileName;
        this.fileType = fileType;
        this.documentType = documentType;
        this.fileSize = fileSize;
        this.status = status;
        this.message = message;
        this.createdAt = createdAt;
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

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}

