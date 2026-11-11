package com.kuwy.ocr.extractor;

import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.TextBlockDto;
import com.kuwy.ocr.exception.OcrProcessingException;
import com.kuwy.ocr.ocr.OcrEngine;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.io.File;
import java.io.IOException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Component
public class PdfExtractor implements DocumentExtractor {

    private static final Logger log = LoggerFactory.getLogger(PdfExtractor.class);

    private final OcrEngine ocrEngine;

    public PdfExtractor(OcrEngine ocrEngine) {
        this.ocrEngine = ocrEngine;
    }

    @Override
    public boolean supports(String mimeType, String fileExtension) {
        return "application/pdf".equalsIgnoreCase(mimeType) || "pdf".equalsIgnoreCase(fileExtension);
    }

    @Override
    public OcrResultDto extract(File file, String mimeType, String language) {
        long startTime = System.currentTimeMillis();

        try (PDDocument document = Loader.loadPDF(file)) {
            int totalPages = document.getNumberOfPages();
            PDFTextStripper stripper = new PDFTextStripper();

            // Check if there is actual native selectable text in the document
            String sampleText = stripper.getText(document).trim();
            boolean isScanned = sampleText.length() < (totalPages * 15);

            if (isScanned) {
                log.info("PDF appears to be scanned or image-based (text length: {} for {} pages). Delegating to OCR engine.",
                        sampleText.length(), totalPages);
                return ocrEngine.process(file, "application/pdf", language);
            }

            // It is a text-based PDF: extract text per page directly
            log.info("Text-based PDF detected with {} pages. Extracting native text.", totalPages);
            List<OcrPageDto> pages = new ArrayList<>();
            StringBuilder fullTextBuilder = new StringBuilder();

            for (int pageIdx = 1; pageIdx <= totalPages; pageIdx++) {
                stripper.setStartPage(pageIdx);
                stripper.setEndPage(pageIdx);
                String pageText = stripper.getText(document).trim();

                OcrPageDto pageDto = new OcrPageDto();
                pageDto.setPageNumber(pageIdx);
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
                fullTextBuilder.append(pageText).append("\n\n");
            }

            OcrResultDto result = new OcrResultDto();
            result.setFileName(file.getName());
            result.setFileType("application/pdf");
            result.setLanguage(language != null ? language : "eng");
            result.setTotalPages(totalPages);
            result.setFullText(fullTextBuilder.toString().trim());
            result.setPages(pages);
            result.setAverageConfidence(100.0);
            result.setRequiresReview(false);
            result.setCreatedAt(LocalDateTime.now());
            result.setProcessingTimeMs(System.currentTimeMillis() - startTime);
            return result;
        } catch (IOException e) {
            log.warn("Failed to extract native text from PDF, falling back to OCR engine: {}", e.getMessage());
            return ocrEngine.process(file, "application/pdf", language);
        } catch (Exception e) {
            throw new OcrProcessingException("Failed to process PDF document: " + e.getMessage(), e);
        }
    }
}

