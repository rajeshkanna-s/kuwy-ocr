package com.kuwy.ocr.pdf.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class PdfToolParams {
    private Integer degrees; // 90, 180, 270
    private String pageRanges; // e.g. "1-2, 4"
    private List<Integer> pages; // page numbers (1-indexed)
    private String watermarkText;
    private Float watermarkOpacity;
    private Integer watermarkFontSize;
    private String pageNumberPosition; // BOTTOM_CENTER, BOTTOM_RIGHT, TOP_CENTER
    private String pageNumberFormat; // PAGE_X_OF_Y, PAGE_X
    private String password;
    private String ownerPassword;
    private String imageFormat; // JPG, PNG
    private Integer dpi; // 150, 300
    private String ocrLanguage; // eng, tam, hin
}

