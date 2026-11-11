package com.kuwy.ocr.extractor;

import com.kuwy.ocr.dto.OcrResultDto;

import java.io.File;

public interface DocumentExtractor {

    /**
     * Checks if this extractor can handle the given MIME type and file extension.
     */
    boolean supports(String mimeType, String fileExtension);

    /**
     * Extracts text, structure, and metadata from the document.
     */
    OcrResultDto extract(File file, String mimeType, String language);
}

