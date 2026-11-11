package com.kuwy.ocr.extractor;

import com.kuwy.ocr.exception.InvalidFileException;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ExtractorFactory {

    private final List<DocumentExtractor> extractors;

    public ExtractorFactory(List<DocumentExtractor> extractors) {
        this.extractors = extractors;
    }

    public DocumentExtractor getExtractor(String mimeType, String fileExtension) {
        for (DocumentExtractor extractor : extractors) {
            if (extractor.supports(mimeType, fileExtension)) {
                return extractor;
            }
        }
        throw new InvalidFileException("Unsupported file format: extension '" + fileExtension + "', mimeType '" + mimeType + "'");
    }
}

