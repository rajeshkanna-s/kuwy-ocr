package com.kuwy.ocr.ocr;

import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.TextBlockDto;
import com.kuwy.ocr.exception.OcrProcessingException;
import net.sourceforge.tess4j.ITessAPI;
import net.sourceforge.tess4j.Tesseract;
import net.sourceforge.tess4j.Word;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.Rectangle;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

@Service
public class TesseractOcrEngine implements OcrEngine {

    private static final Logger log = LoggerFactory.getLogger(TesseractOcrEngine.class);
    private static final Pattern MONEY_OR_TOTAL = Pattern.compile("(?i)(total|subtotal|amount|due|balance|invoice)\\s*[:$€£]?\\s*[0-9OIl]+");

    private final OcrProperties ocrProperties;
    private final ImagePreProcessor imagePreProcessor;

    public TesseractOcrEngine(OcrProperties ocrProperties, ImagePreProcessor imagePreProcessor) {
        this.ocrProperties = ocrProperties;
        this.imagePreProcessor = imagePreProcessor;
    }

    @Override
    public String getEngineName() {
        return "Tesseract-Local";
    }

    private Tesseract createTesseractInstance(String language) {
        Tesseract tesseract = new Tesseract();

        String configuredPath = ocrProperties.getTessdataPath();
        Path dataPath = Paths.get(configuredPath).toAbsolutePath().normalize();

        if (!Files.exists(dataPath.resolve("eng.traineddata"))) {
            // Check relative to working directory or user home
            Path fallback = Paths.get("backend", "src", "main", "resources", "tessdata").toAbsolutePath().normalize();
            if (Files.exists(fallback.resolve("eng.traineddata"))) {
                dataPath = fallback;
            } else {
                Path userHomeFallback = Paths.get(System.getProperty("user.home"), ".kuwy-ocr", "tessdata").toAbsolutePath();
                if (Files.exists(userHomeFallback.resolve("eng.traineddata"))) {
                    dataPath = userHomeFallback;
                }
            }
        }

        log.debug("Using Tesseract datapath: {}", dataPath);
        tesseract.setDatapath(dataPath.toString());
        tesseract.setLanguage(language != null && !language.isBlank() ? language : ocrProperties.getDefaultLanguage());
        tesseract.setPageSegMode(ITessAPI.TessPageSegMode.PSM_AUTO);
        tesseract.setOcrEngineMode(ITessAPI.TessOcrEngineMode.OEM_LSTM_ONLY);
        return tesseract;
    }

    @Override
    public OcrResultDto process(File file, String mimeType, String language) {
        long startTime = System.currentTimeMillis();
        Tesseract tesseract = createTesseractInstance(language);

        OcrResultDto result = new OcrResultDto();
        result.setLanguage(language != null ? language : ocrProperties.getDefaultLanguage());
        result.setFileType(mimeType);
        result.setFileName(file.getName());
        result.setCreatedAt(LocalDateTime.now());

        List<OcrPageDto> pages = new ArrayList<>();
        StringBuilder fullTextBuilder = new StringBuilder();
        List<String> warnings = new ArrayList<>();
        double totalConfidenceSum = 0;
        int pageCount = 0;

        try {
            if ("application/pdf".equalsIgnoreCase(mimeType) || file.getName().toLowerCase().endsWith(".pdf")) {
                // PDF processing
                try (PDDocument document = Loader.loadPDF(file)) {
                    PDFRenderer renderer = new PDFRenderer(document);
                    int numPages = document.getNumberOfPages();
                    pageCount = numPages;

                    for (int pageIdx = 0; pageIdx < numPages; pageIdx++) {
                        int pageNum = pageIdx + 1;
                        BufferedImage originalImage = renderer.renderImageWithDPI(pageIdx, ocrProperties.getRenderDpi(), ImageType.RGB);
                        BufferedImage preprocessed = imagePreProcessor.preprocess(originalImage);

                        OcrPageDto pageDto = processSingleImage(tesseract, preprocessed, pageNum, warnings);
                        pages.add(pageDto);
                        fullTextBuilder.append(pageDto.getText()).append("\n\n");
                        totalConfidenceSum += pageDto.getConfidence();
                    }
                }
            } else {
                // Image processing (JPG, PNG, etc.)
                BufferedImage originalImage = ImageIO.read(file);
                if (originalImage == null) {
                    throw new OcrProcessingException("Failed to decode image from file: " + file.getName());
                }
                pageCount = 1;
                BufferedImage preprocessed = imagePreProcessor.preprocess(originalImage);
                OcrPageDto pageDto = processSingleImage(tesseract, preprocessed, 1, warnings);
                pages.add(pageDto);
                fullTextBuilder.append(pageDto.getText());
                totalConfidenceSum += pageDto.getConfidence();
            }
        } catch (IOException e) {
            throw new OcrProcessingException("I/O error during OCR document processing: " + e.getMessage(), e);
        } catch (Exception e) {
            throw new OcrProcessingException("Error running Tesseract OCR: " + e.getMessage(), e);
        }

        double avgConfidence = pageCount > 0 ? (totalConfidenceSum / pageCount) : 0.0;
        avgConfidence = Math.round(avgConfidence * 100.0) / 100.0;

        result.setPages(pages);
        result.setTotalPages(pageCount);
        result.setFullText(fullTextBuilder.toString().trim());
        result.setAverageConfidence(avgConfidence);
        result.setProcessingTimeMs(System.currentTimeMillis() - startTime);

        // Quality check & warning generation
        if (avgConfidence < ocrProperties.getLowConfidenceThreshold()) {
            warnings.add("Overall average confidence (" + avgConfidence + "%) is below the quality threshold ("
                    + ocrProperties.getLowConfidenceThreshold() + "%).");
            result.setRequiresReview(true);
        }

        if (MONEY_OR_TOTAL.matcher(result.getFullText()).find()) {
            // Check for common OCR confusion like 1O0.00 instead of 100.00
            if (Pattern.compile("\\$[0-9]*[OIl][0-9]*").matcher(result.getFullText()).find()) {
                warnings.add("Possible digit/letter confusion detected near currency amount (e.g. 'O' or 'I' inside numbers).");
                result.setRequiresReview(true);
            }
        }

        result.setWarnings(warnings);
        return result;
    }

    private OcrPageDto processSingleImage(Tesseract tesseract, BufferedImage image, int pageNum, List<String> warnings) {
        OcrPageDto pageDto = new OcrPageDto();
        pageDto.setPageNumber(pageNum);

        try {
            List<Word> words = tesseract.getWords(image, ITessAPI.TessPageIteratorLevel.RIL_WORD);
            List<TextBlockDto> blocks = new ArrayList<>();
            StringBuilder textBuilder = new StringBuilder();
            double wordConfidenceSum = 0;
            int lowConfidenceWordCount = 0;

            int lastCenterY = -1;
            int lastHeight = 0;
            int lastX = -1;

            for (Word word : words) {
                String wordText = word.getText();
                if (wordText == null || wordText.isBlank()) {
                    continue;
                }
                String trimmedWord = wordText.trim();
                float conf = word.getConfidence();
                Rectangle rect = word.getBoundingBox();

                int x = rect != null ? rect.x : 0;
                int y = rect != null ? rect.y : 0;
                int w = rect != null ? rect.width : 0;
                int h = rect != null ? rect.height : 0;
                int centerY = y + (h / 2);

                blocks.add(new TextBlockDto(
                        trimmedWord,
                        x,
                        y,
                        w,
                        h,
                        Math.round(conf * 10.0) / 10.0
                ));

                if (textBuilder.length() > 0) {
                    int tolerance = Math.max(18, (int) (Math.max(h, lastHeight) * 0.65));
                    boolean isNewLine = lastCenterY >= 0 && (Math.abs(centerY - lastCenterY) > tolerance || x < lastX - 40);
                    if (isNewLine) {
                        textBuilder.append("\n");
                    } else {
                        textBuilder.append(" ");
                    }
                }

                textBuilder.append(trimmedWord);
                lastCenterY = centerY;
                lastHeight = h;
                lastX = x + w;

                wordConfidenceSum += conf;

                if (conf < ocrProperties.getLowConfidenceThreshold()) {
                    lowConfidenceWordCount++;
                }
            }

            int validWordCount = blocks.size();
            double pageConfidence = validWordCount > 0 ? (wordConfidenceSum / validWordCount) : 0.0;
            pageConfidence = Math.round(pageConfidence * 100.0) / 100.0;

            if (lowConfidenceWordCount > 0 && validWordCount > 0) {
                double lowConfRatio = (double) lowConfidenceWordCount / validWordCount;
                if (lowConfRatio > 0.25) {
                    warnings.add("Page " + pageNum + ": " + lowConfidenceWordCount + " words have confidence below "
                            + ocrProperties.getLowConfidenceThreshold() + "%");
                }
            }

            String fullPageText = textBuilder.toString().trim();
            if (fullPageText.isEmpty()) {
                // Fallback to direct doOCR if words iterator produced empty string
                fullPageText = tesseract.doOCR(image).trim();
            }

            pageDto.setText(fullPageText);
            pageDto.setConfidence(pageConfidence);
            pageDto.setBlocks(blocks);
            return pageDto;
        } catch (Exception e) {
            log.error("Failed to OCR page {}: {}", pageNum, e.getMessage(), e);
            pageDto.setText("");
            pageDto.setConfidence(0.0);
            return pageDto;
        }
    }
}
