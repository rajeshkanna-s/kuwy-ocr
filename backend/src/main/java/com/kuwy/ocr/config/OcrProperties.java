package com.kuwy.ocr.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import java.util.List;

@ConfigurationProperties(prefix = "kuwy.ocr")
public class OcrProperties {
    private String uploadDir = System.getProperty("user.home") + "/.kuwy-ocr/uploads";
    private boolean deleteFileAfterExtraction = true;
    private String tessdataPath = "src/main/resources/tessdata";
    private String defaultLanguage = "eng";
    private int renderDpi = 300;
    private double lowConfidenceThreshold = 70.0;
    private List<String> allowedExtensions = List.of("jpg", "jpeg", "png", "pdf", "txt", "doc", "docx");

    public String getUploadDir() {
        return uploadDir;
    }

    public void setUploadDir(String uploadDir) {
        this.uploadDir = uploadDir;
    }

    public boolean isDeleteFileAfterExtraction() {
        return deleteFileAfterExtraction;
    }

    public void setDeleteFileAfterExtraction(boolean deleteFileAfterExtraction) {
        this.deleteFileAfterExtraction = deleteFileAfterExtraction;
    }

    public String getTessdataPath() {
        return tessdataPath;
    }

    public void setTessdataPath(String tessdataPath) {
        this.tessdataPath = tessdataPath;
    }

    public String getDefaultLanguage() {
        return defaultLanguage;
    }

    public void setDefaultLanguage(String defaultLanguage) {
        this.defaultLanguage = defaultLanguage;
    }

    public int getRenderDpi() {
        return renderDpi;
    }

    public void setRenderDpi(int renderDpi) {
        this.renderDpi = renderDpi;
    }

    public double getLowConfidenceThreshold() {
        return lowConfidenceThreshold;
    }

    public void setLowConfidenceThreshold(double lowConfidenceThreshold) {
        this.lowConfidenceThreshold = lowConfidenceThreshold;
    }

    public List<String> getAllowedExtensions() {
        return allowedExtensions;
    }

    public void setAllowedExtensions(List<String> allowedExtensions) {
        this.allowedExtensions = allowedExtensions;
    }
}

