package com.kuwy.ocr.extractor;

import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.TextBlockDto;
import com.kuwy.ocr.exception.OcrProcessingException;
import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.xwpf.usermodel.IBodyElement;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFTable;
import org.apache.poi.xwpf.usermodel.XWPFTableCell;
import org.apache.poi.xwpf.usermodel.XWPFTableRow;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Component
public class WordExtractor implements DocumentExtractor {

    private static final Logger log = LoggerFactory.getLogger(WordExtractor.class);

    @Override
    public boolean supports(String mimeType, String fileExtension) {
        if ("doc".equalsIgnoreCase(fileExtension) || "docx".equalsIgnoreCase(fileExtension)) {
            return true;
        }
        if (mimeType == null) return false;
        return mimeType.equalsIgnoreCase("application/msword")
                || mimeType.equalsIgnoreCase("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    @Override
    public OcrResultDto extract(File file, String mimeType, String language) {
        long startTime = System.currentTimeMillis();
        String fileNameLower = file.getName().toLowerCase();
        StringBuilder textBuilder = new StringBuilder();
        List<TextBlockDto> blocks = new ArrayList<>();

        try (InputStream fis = new FileInputStream(file)) {
            if (fileNameLower.endsWith(".docx") || "application/vnd.openxmlformats-officedocument.wordprocessingml.document".equalsIgnoreCase(mimeType)) {
                try (XWPFDocument docx = new XWPFDocument(fis)) {
                    int y = 20;
                    for (IBodyElement elem : docx.getBodyElements()) {
                        if (elem instanceof XWPFParagraph p) {
                            String pText = p.getText();
                            if (pText != null && !pText.isBlank()) {
                                textBuilder.append(pText).append("\n");
                                blocks.add(new TextBlockDto(pText.trim(), 20, y, 600, 20, 100.0));
                                y += 24;
                            }
                        } else if (elem instanceof XWPFTable table) {
                            for (XWPFTableRow row : table.getRows()) {
                                StringBuilder rowText = new StringBuilder();
                                for (XWPFTableCell cell : row.getTableCells()) {
                                    rowText.append(cell.getText()).append(" | ");
                                }
                                String line = rowText.toString().trim();
                                if (!line.isBlank()) {
                                    textBuilder.append(line).append("\n");
                                    blocks.add(new TextBlockDto(line, 20, y, 600, 20, 100.0));
                                    y += 24;
                                }
                            }
                        }
                    }
                }
            } else {
                // Classic .doc format
                try (HWPFDocument doc = new HWPFDocument(fis)) {
                    org.apache.poi.hwpf.extractor.WordExtractor extractor = new org.apache.poi.hwpf.extractor.WordExtractor(doc);
                    String[] paragraphs = extractor.getParagraphText();
                    int y = 20;
                    for (String p : paragraphs) {
                        if (p != null && !p.isBlank()) {
                            textBuilder.append(p.trim()).append("\n");
                            blocks.add(new TextBlockDto(p.trim(), 20, y, 600, 20, 100.0));
                            y += 24;
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.error("Error extracting text from Word document: {}", e.getMessage(), e);
            throw new OcrProcessingException("Failed to extract text from Word document: " + e.getMessage(), e);
        }

        String fullText = textBuilder.toString().trim();

        OcrResultDto result = new OcrResultDto();
        result.setFileName(file.getName());
        result.setFileType(mimeType);
        result.setLanguage(language != null ? language : "eng");
        result.setFullText(fullText);
        result.setAverageConfidence(100.0);
        result.setRequiresReview(false);
        result.setCreatedAt(LocalDateTime.now());
        result.setTotalPages(1);

        OcrPageDto page = new OcrPageDto();
        page.setPageNumber(1);
        page.setText(fullText);
        page.setConfidence(100.0);
        page.setBlocks(blocks);

        result.setPages(List.of(page));
        result.setProcessingTimeMs(System.currentTimeMillis() - startTime);
        return result;
    }
}

