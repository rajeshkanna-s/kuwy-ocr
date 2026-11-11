package com.kuwy.ocr.ocr;

import com.kuwy.ocr.dto.OcrResultDto;

import java.io.File;

public interface OcrEngine {

    /**
     * Process a file (image or scanned document) and extract text, pages, and confidence metrics.
     *
     * @param file     File to process
     * @param mimeType MIME type
     * @param language Language code (e.g. "eng")
     * @return OcrResultDto containing pages, confidence, and text blocks
     */
    OcrResultDto process(File file, String mimeType, String language);

    /**
     * Engine identifier name.
     */
    String getEngineName();
}

