package com.kuwy.ocr.extractor;

import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.ocr.OcrEngine;
import org.springframework.stereotype.Component;

import java.io.File;

@Component
public class ImageOcrExtractor implements DocumentExtractor {

    private final OcrEngine ocrEngine;

    public ImageOcrExtractor(OcrEngine ocrEngine) {
        this.ocrEngine = ocrEngine;
    }

    @Override
    public boolean supports(String mimeType, String fileExtension) {
        if (fileExtension != null) {
            String ext = fileExtension.toLowerCase();
            if (ext.equals("jpg") || ext.equals("jpeg") || ext.equals("png")) {
                return true;
            }
        }
        if (mimeType != null) {
            String mt = mimeType.toLowerCase();
            return mt.equals("image/jpeg") || mt.equals("image/png") || mt.equals("image/jpg");
        }
        return false;
    }

    @Override
    public OcrResultDto extract(File file, String mimeType, String language) {
        return ocrEngine.process(file, mimeType, language);
    }
}

