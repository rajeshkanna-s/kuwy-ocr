package com.kuwy.ocr.dto;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class KycPacketCheckResponse {
    private String overallStatus; // APPROVED, REVIEW_REQUIRED, MISMATCH_DETECTED
    private int matchScorePercent;
    private int totalDocumentsChecked;
    private List<PacketDocumentSummary> documents = new ArrayList<>();
    private List<FieldComparisonRow> fieldComparisons = new ArrayList<>();
    private List<String> discrepancies = new ArrayList<>();
    private List<String> passedChecks = new ArrayList<>();

    public static class PacketDocumentSummary {
        private Long documentId;
        private String fileName;
        private String documentType;
        private String primaryId;
        private String holderName;
        private String dob;
        private boolean checksumValid;

        public Long getDocumentId() { return documentId; }
        public void setDocumentId(Long documentId) { this.documentId = documentId; }
        public String getFileName() { return fileName; }
        public void setFileName(String fileName) { this.fileName = fileName; }
        public String getDocumentType() { return documentType; }
        public void setDocumentType(String documentType) { this.documentType = documentType; }
        public String getPrimaryId() { return primaryId; }
        public void setPrimaryId(String primaryId) { this.primaryId = primaryId; }
        public String getHolderName() { return holderName; }
        public void setHolderName(String holderName) { this.holderName = holderName; }
        public String getDob() { return dob; }
        public void setDob(String dob) { this.dob = dob; }
        public boolean isChecksumValid() { return checksumValid; }
        public void setChecksumValid(boolean checksumValid) { this.checksumValid = checksumValid; }
    }

    public static class FieldComparisonRow {
        private String fieldName;
        private String status; // MATCH, PARTIAL_MATCH, MISMATCH, SINGLE_SOURCE
        private double similarityPercent;
        private Map<String, String> valuesByDocument = new LinkedHashMap<>();
        private String note;

        public String getFieldName() { return fieldName; }
        public void setFieldName(String fieldName) { this.fieldName = fieldName; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public double getSimilarityPercent() { return similarityPercent; }
        public void setSimilarityPercent(double similarityPercent) { this.similarityPercent = similarityPercent; }
        public Map<String, String> getValuesByDocument() { return valuesByDocument; }
        public void setValuesByDocument(Map<String, String> valuesByDocument) { this.valuesByDocument = valuesByDocument; }
        public String getNote() { return note; }
        public void setNote(String note) { this.note = note; }
    }

    public String getOverallStatus() { return overallStatus; }
    public void setOverallStatus(String overallStatus) { this.overallStatus = overallStatus; }
    public int getMatchScorePercent() { return matchScorePercent; }
    public void setMatchScorePercent(int matchScorePercent) { this.matchScorePercent = matchScorePercent; }
    public int getTotalDocumentsChecked() { return totalDocumentsChecked; }
    public void setTotalDocumentsChecked(int totalDocumentsChecked) { this.totalDocumentsChecked = totalDocumentsChecked; }
    public List<PacketDocumentSummary> getDocuments() { return documents; }
    public void setDocuments(List<PacketDocumentSummary> documents) { this.documents = documents; }
    public List<FieldComparisonRow> getFieldComparisons() { return fieldComparisons; }
    public void setFieldComparisons(List<FieldComparisonRow> fieldComparisons) { this.fieldComparisons = fieldComparisons; }
    public List<String> getDiscrepancies() { return discrepancies; }
    public void setDiscrepancies(List<String> discrepancies) { this.discrepancies = discrepancies; }
    public List<String> getPassedChecks() { return passedChecks; }
    public void setPassedChecks(List<String> passedChecks) { this.passedChecks = passedChecks; }
}
