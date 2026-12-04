package com.kuwy.ocr.dto;

import com.kuwy.ocr.model.DocumentType;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class OcrResultDto {
    private Long documentId;
    private String uniqueId;
    private String fileName;
    private String fileType;
    private DocumentType documentType = DocumentType.OTHERS;
    private String status;
    private String language;
    private int totalPages;
    private String fullText;
    private List<OcrPageDto> pages = new ArrayList<>();
    private ExtractedFieldsDto extractedFields;
    private double averageConfidence;
    private boolean requiresReview;
    private List<String> warnings = new ArrayList<>();
    private long processingTimeMs;
    private String processingDuration;
    private String processingDurationDetailed;
    private LocalDateTime createdAt;

    public OcrResultDto() {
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
        this.documentType = documentType != null ? documentType : DocumentType.OTHERS;
    }

    public ExtractedFieldsDto getExtractedFields() {
        return extractedFields;
    }

    public void setExtractedFields(ExtractedFieldsDto extractedFields) {
        this.extractedFields = extractedFields;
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

    public int getTotalPages() {
        return totalPages;
    }

    public void setTotalPages(int totalPages) {
        this.totalPages = totalPages;
    }

    public String getFullText() {
        return fullText;
    }

    public void setFullText(String fullText) {
        this.fullText = fullText;
    }

    public List<OcrPageDto> getPages() {
        return pages;
    }

    public void setPages(List<OcrPageDto> pages) {
        this.pages = pages != null ? pages : new ArrayList<>();
    }

    public double getAverageConfidence() {
        return averageConfidence;
    }

    public void setAverageConfidence(double averageConfidence) {
        this.averageConfidence = averageConfidence;
    }

    public boolean isRequiresReview() {
        return requiresReview;
    }

    public void setRequiresReview(boolean requiresReview) {
        this.requiresReview = requiresReview;
    }

    public List<String> getWarnings() {
        return warnings;
    }

    public void setWarnings(List<String> warnings) {
        this.warnings = warnings != null ? warnings : new ArrayList<>();
    }

    public long getProcessingTimeMs() {
        return processingTimeMs;
    }

    public static String formatDuration(long processingTimeMs) {
        if (processingTimeMs <= 0) return "0.00s";
        long totalSeconds = processingTimeMs / 1000;
        long minutes = totalSeconds / 60;
        double remSeconds = (processingTimeMs % 60000) / 1000.0;
        if (minutes > 0) {
            return String.format("%dm %04.2fs", minutes, remSeconds);
        } else {
            return String.format("%.2fs", remSeconds);
        }
    }

    public static String formatDurationDetailed(long processingTimeMs) {
        if (processingTimeMs <= 0) return "0 sec (0 ms)";
        long totalSeconds = processingTimeMs / 1000;
        long minutes = totalSeconds / 60;
        double remSeconds = (processingTimeMs % 60000) / 1000.0;
        if (minutes > 0) {
            return String.format("%d min %04.2f sec (%d ms)", minutes, remSeconds, processingTimeMs);
        } else {
            return String.format("%.2f sec (%d ms)", remSeconds, processingTimeMs);
        }
    }

    public void setProcessingTimeMs(long processingTimeMs) {
        this.processingTimeMs = processingTimeMs;
        this.processingDuration = formatDuration(processingTimeMs);
        this.processingDurationDetailed = formatDurationDetailed(processingTimeMs);
    }

    public String getProcessingDuration() {
        if (processingDuration == null && processingTimeMs > 0) {
            setProcessingTimeMs(processingTimeMs);
        }
        return processingDuration;
    }

    public void setProcessingDuration(String processingDuration) {
        this.processingDuration = processingDuration;
    }

    public String getProcessingDurationDetailed() {
        if (processingDurationDetailed == null && processingTimeMs > 0) {
            setProcessingTimeMs(processingTimeMs);
        }
        return processingDurationDetailed;
    }

    public void setProcessingDurationDetailed(String processingDurationDetailed) {
        this.processingDurationDetailed = processingDurationDetailed;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}

