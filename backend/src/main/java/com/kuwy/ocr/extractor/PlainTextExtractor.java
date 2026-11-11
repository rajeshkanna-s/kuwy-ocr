package com.kuwy.ocr.extractor;

import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.TextBlockDto;
import com.kuwy.ocr.exception.OcrProcessingException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.File;
import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Component
public class PlainTextExtractor implements DocumentExtractor {

    private static final Logger log = LoggerFactory.getLogger(PlainTextExtractor.class);

    @Override
    public boolean supports(String mimeType, String fileExtension) {
        return "text/plain".equalsIgnoreCase(mimeType) || "txt".equalsIgnoreCase(fileExtension);
    }

    @Override
    public OcrResultDto extract(File file, String mimeType, String language) {
        long startTime = System.currentTimeMillis();
        String content;
        try {
            // Try UTF-8 first, fallback to ISO-8859-1
            try {
                content = Files.readString(file.toPath(), StandardCharsets.UTF_8);
            } catch (Exception e) {
                log.debug("Falling back to ISO-8859-1 encoding for {}: {}", file.getName(), e.getMessage());
                content = Files.readString(file.toPath(), StandardCharsets.ISO_8859_1);
            }
        } catch (IOException e) {
            throw new OcrProcessingException("Failed to read text file: " + file.getName(), e);
        }

        OcrResultDto result = new OcrResultDto();
        result.setFileName(file.getName());
        result.setFileType("text/plain");
        result.setLanguage(language != null ? language : "eng");
        result.setCreatedAt(LocalDateTime.now());
        result.setFullText(content != null ? content.trim() : "");
        result.setAverageConfidence(100.0);
        result.setRequiresReview(false);

        // Split by form feeds or large blocks if available, otherwise single page
        String[] pageSplits = content != null ? content.split("\f") : new String[]{""};
        List<OcrPageDto> pages = new ArrayList<>();

        for (int i = 0; i < pageSplits.length; i++) {
            String pageText = pageSplits[i].trim();
            OcrPageDto pageDto = new OcrPageDto();
            pageDto.setPageNumber(i + 1);
            pageDto.setText(pageText);
            pageDto.setConfidence(100.0);

            List<TextBlockDto> blocks = new ArrayList<>();
            String[] lines = pageText.split("\r?\n");
            int y = 20;
            for (String line : lines) {
                if (!line.isBlank()) {
                    blocks.add(new TextBlockDto(line.trim(), 20, y, 600, 20, 100.0));
                    y += 24;
                }
            }
            pageDto.setBlocks(blocks);
            pages.add(pageDto);
        }

        result.setPages(pages);
        result.setTotalPages(pages.size());
        result.setProcessingTimeMs(System.currentTimeMillis() - startTime);
        return result;
    }
}

