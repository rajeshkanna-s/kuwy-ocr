package com.kuwy.ocr.dto;

import java.util.ArrayList;
import java.util.List;

public class OcrPageDto {
    private int pageNumber;
    private String text;
    private double confidence;
    private List<TextBlockDto> blocks = new ArrayList<>();

    public OcrPageDto() {
    }

    public OcrPageDto(int pageNumber, String text, double confidence, List<TextBlockDto> blocks) {
        this.pageNumber = pageNumber;
        this.text = text;
        this.confidence = confidence;
        this.blocks = blocks != null ? blocks : new ArrayList<>();
    }

    public int getPageNumber() {
        return pageNumber;
    }

    public void setPageNumber(int pageNumber) {
        this.pageNumber = pageNumber;
    }

    public String getText() {
        return text;
    }

    public void setText(String text) {
        this.text = text;
    }

    public double getConfidence() {
        return confidence;
    }

    public void setConfidence(double confidence) {
        this.confidence = confidence;
    }

    public List<TextBlockDto> getBlocks() {
        return blocks;
    }

    public void setBlocks(List<TextBlockDto> blocks) {
        this.blocks = blocks != null ? blocks : new ArrayList<>();
    }
}

