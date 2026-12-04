package com.kuwy.ocr.ocr;

import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.dto.TextBlockDto;
import com.kuwy.ocr.exception.OcrProcessingException;
import jakarta.annotation.PreDestroy;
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
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

@Service
public class TesseractOcrEngine implements OcrEngine {

    private static final Logger log = LoggerFactory.getLogger(TesseractOcrEngine.class);
    private static final Pattern MONEY_OR_TOTAL = Pattern.compile("(?i)(total|subtotal|amount|due|balance|invoice)\\s*[:$€£]?\\s*[0-9OIl]+");

    private final OcrProperties ocrProperties;
    private final ImagePreProcessor imagePreProcessor;
    private final ExecutorService ocrExecutor;
    private volatile Path cachedDataPath;

    public TesseractOcrEngine(OcrProperties ocrProperties, ImagePreProcessor imagePreProcessor) {
        this.ocrProperties = ocrProperties;
        this.imagePreProcessor = imagePreProcessor;
        int workers = Math.min(4, Math.max(2, Runtime.getRuntime().availableProcessors()));
        this.ocrExecutor = Executors.newFixedThreadPool(workers, r -> {
            Thread t = new Thread(r, "kuwy-ocr-worker");
            t.setDaemon(true);
            return t;
        });
    }

    @PreDestroy
    public void shutdown() {
        ocrExecutor.shutdownNow();
    }

    @Override
    public String getEngineName() {
        return "Tesseract-Local";
    }

    private Path resolveDataPath() {
        Path cached = this.cachedDataPath;
        if (cached != null) {
            return cached;
        }
        String configuredPath = ocrProperties.getTessdataPath();
        Path dataPath = Paths.get(configuredPath).toAbsolutePath().normalize();

        if (!Files.exists(dataPath.resolve("eng.traineddata"))) {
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
        this.cachedDataPath = dataPath;
        return dataPath;
    }

    /**
     * Resolves the language model for primary OCR passes.
     * Uses fast, accurate single-language 'eng' when default English is requested rather than evaluating
     * multiple Indic LSTM decoders simultaneously, which cuts latency ~3x and improves Latin/digit confidence.
     */
    private String resolvePrimaryLanguage(Path dataPath, String requestedLang) {
        if (requestedLang == null || requestedLang.isBlank() || requestedLang.equalsIgnoreCase("eng")) {
            return "eng";
        }
        List<String> valid = new ArrayList<>();
        for (String token : requestedLang.split("\\+")) {
            String lang = token.trim().toLowerCase();
            if (!lang.isEmpty() && Files.exists(dataPath.resolve(lang + ".traineddata"))) {
                valid.add(lang);
            }
        }
        return valid.isEmpty() ? "eng" : String.join("+", valid);
    }

    private String resolveFallbackBilingualLanguage(Path dataPath, String primaryLang) {
        if (primaryLang != null && primaryLang.contains("+")) {
            return primaryLang;
        }
        List<String> langs = new ArrayList<>();
        langs.add("eng");
        if (Files.exists(dataPath.resolve("tam.traineddata"))) langs.add("tam");
        if (Files.exists(dataPath.resolve("hin.traineddata"))) langs.add("hin");
        return String.join("+", langs);
    }

    private Tesseract createTesseractInstance(Path dataPath, String language, int pageSegMode) {
        Tesseract tesseract = new Tesseract();
        tesseract.setDatapath(dataPath.toString());
        tesseract.setLanguage(language);
        tesseract.setPageSegMode(pageSegMode);
        tesseract.setOcrEngineMode(ITessAPI.TessOcrEngineMode.OEM_LSTM_ONLY);
        tesseract.setVariable("user_defined_dpi", "300");
        tesseract.setVariable("tessedit_parallelize", "0");
        return tesseract;
    }

    @Override
    public OcrResultDto process(File file, String mimeType, String language) {
        long startTime = System.currentTimeMillis();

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
                try (PDDocument document = Loader.loadPDF(file)) {
                    PDFRenderer renderer = new PDFRenderer(document);
                    int numPages = document.getNumberOfPages();
                    pageCount = numPages;
                    int effectiveDpi = Math.max(150, Math.min(ocrProperties.getRenderDpi(), 240));

                    for (int pageIdx = 0; pageIdx < numPages; pageIdx++) {
                        int pageNum = pageIdx + 1;
                        BufferedImage originalImage = renderer.renderImageWithDPI(pageIdx, effectiveDpi, ImageType.RGB);
                        OcrPageDto pageDto = processMultiPassImage(originalImage, language, pageNum, warnings);
                        pages.add(pageDto);
                        fullTextBuilder.append(pageDto.getText()).append("\n\n");
                        totalConfidenceSum += pageDto.getConfidence();
                    }
                }
            } else {
                BufferedImage originalImage = ImageIO.read(file);
                if (originalImage == null) {
                    throw new OcrProcessingException("Failed to decode image from file: " + file.getName());
                }
                pageCount = 1;
                OcrPageDto pageDto = processMultiPassImage(originalImage, language, 1, warnings);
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

        if (avgConfidence < ocrProperties.getLowConfidenceThreshold()) {
            warnings.add("Overall average confidence (" + avgConfidence + "%) is below the quality threshold ("
                    + ocrProperties.getLowConfidenceThreshold() + "%).");
            result.setRequiresReview(true);
        }

        if (MONEY_OR_TOTAL.matcher(result.getFullText()).find()) {
            if (Pattern.compile("\\$[0-9]*[OIl][0-9]*").matcher(result.getFullText()).find()) {
                warnings.add("Possible digit/letter confusion detected near currency amount (e.g. 'O' or 'I' inside numbers).");
                result.setRequiresReview(true);
            }
        }

        result.setWarnings(warnings);
        return result;
    }

    /**
     * Runs independent high-precision OCR passes in parallel across worker threads:
     * - Pass 1: PSM_AUTO (3) on contrast-normalized sharpened 8-bit grayscale image.
     * - Pass 2: PSM_SPARSE_TEXT (11) on clean normalized RGB image for isolated/bottom ID numbers.
     * - Landscape ID Card Sector Crops (or Pass 3 PSM_SINGLE_BLOCK for portrait/document pages):
     *   - Sector A (Right text block): Name, DOB, Gender (preprocessed crop).
     *   - Sector B (Bottom ID block): 12-digit Aadhaar ID, VID, DL number (preprocessed crop).
     */
    private OcrPageDto processMultiPassImage(BufferedImage originalImage, String language, int pageNum, List<String> warnings) {
        Path dataPath = resolveDataPath();
        String primaryLang = resolvePrimaryLanguage(dataPath, language);

        // Prepare images concurrently before native OCR
        CompletableFuture<BufferedImage> preFuture = CompletableFuture.supplyAsync(
                () -> imagePreProcessor.preprocess(originalImage), ocrExecutor);
        CompletableFuture<BufferedImage> rgbFuture = CompletableFuture.supplyAsync(
                () -> imagePreProcessor.upscaleOnly(originalImage), ocrExecutor);

        int w = originalImage.getWidth();
        int h = originalImage.getHeight();
        boolean isLandscapeCard = w > 200 && h > 150 && w >= (int) (h * 1.1);

        BufferedImage preparedInfoBox = null;
        BufferedImage preparedIdBox = null;
        if (isLandscapeCard) {
            int rx = (int) (w * 0.30);
            int ry = (int) (h * 0.15);
            int rw = (int) (w * 0.58);
            int rh = (int) (h * 0.50);
            if (rx + rw <= w && ry + rh <= h) {
                preparedInfoBox = imagePreProcessor.prepareCropForOcr(originalImage.getSubimage(rx, ry, rw, rh));
            }
            int idX = (int) (w * 0.18);
            int idY = (int) (h * 0.65);
            int idW = (int) (w * 0.64);
            int idH = (int) (h * 0.25);
            if (idX + idW <= w && idY + idH <= h) {
                preparedIdBox = imagePreProcessor.prepareCropForOcr(originalImage.getSubimage(idX, idY, idW, idH));
            }
        }

        BufferedImage preprocessed = preFuture.join();
        BufferedImage upscaledRgb = rgbFuture.join();

        CompletableFuture<OcrPageDto> pass1Future = CompletableFuture.supplyAsync(() -> {
            Tesseract tess = createTesseractInstance(dataPath, primaryLang, ITessAPI.TessPageSegMode.PSM_AUTO);
            return runSinglePass(tess, preprocessed, pageNum);
        }, ocrExecutor);

        CompletableFuture<OcrPageDto> pass2Future = CompletableFuture.supplyAsync(() -> {
            Tesseract tess = createTesseractInstance(dataPath, primaryLang, ITessAPI.TessPageSegMode.PSM_SPARSE_TEXT);
            return runSinglePass(tess, upscaledRgb, pageNum);
        }, ocrExecutor);

        CompletableFuture<List<String>> sectorAFuture = null;
        CompletableFuture<List<String>> sectorBFuture = null;
        CompletableFuture<OcrPageDto> blockPassFuture = null;

        if (isLandscapeCard) {
            final BufferedImage infoImg = preparedInfoBox;
            if (infoImg != null) {
                sectorAFuture = CompletableFuture.supplyAsync(() ->
                        runCropOcrLines(dataPath, "eng", ITessAPI.TessPageSegMode.PSM_AUTO, infoImg), ocrExecutor);
            }
            final BufferedImage idImg = preparedIdBox;
            if (idImg != null) {
                sectorBFuture = CompletableFuture.supplyAsync(() ->
                        runCropOcrLines(dataPath, "eng", ITessAPI.TessPageSegMode.PSM_SINGLE_BLOCK, idImg), ocrExecutor);
            }
        } else {
            blockPassFuture = CompletableFuture.supplyAsync(() -> {
                Tesseract tess = createTesseractInstance(dataPath, primaryLang, ITessAPI.TessPageSegMode.PSM_SINGLE_BLOCK);
                return runSinglePass(tess, preprocessed, pageNum);
            }, ocrExecutor);
        }

        OcrPageDto pass1 = pass1Future.join();
        OcrPageDto pass2 = pass2Future.join();
        OcrPageDto pass3 = blockPassFuture != null ? blockPassFuture.join() : null;

        List<OcrPageDto> allPasses = new ArrayList<>();
        allPasses.add(pass1);
        allPasses.add(pass2);
        if (pass3 != null) {
            allPasses.add(pass3);
        }

        List<TextBlockDto> allBlocks = new ArrayList<>();
        for (OcrPageDto p : allPasses) {
            if (p.getBlocks() != null) {
                allBlocks.addAll(p.getBlocks());
            }
        }

        List<String> sectorLines = new ArrayList<>();
        if (sectorAFuture != null) sectorLines.addAll(sectorAFuture.join());
        if (sectorBFuture != null) sectorLines.addAll(sectorBFuture.join());

        // Merge blocks & lines across passes so no text region (especially bottom Aadhar/PAN/DL numbers) is missed
        List<TextBlockDto> mergedBlocks = mergeBlockList(allBlocks);

        // Sort merged blocks top-to-bottom (by line band), then left-to-right (by x)
        mergedBlocks.sort((a, b) -> {
            int centerA = a.getY() + (a.getHeight() / 2);
            int centerB = b.getY() + (b.getHeight() / 2);
            int tol = Math.max(16, (int) (Math.max(a.getHeight(), b.getHeight()) * 0.6));
            if (Math.abs(centerA - centerB) <= tol) {
                return Integer.compare(a.getX(), b.getX());
            }
            return Integer.compare(centerA, centerB);
        });

        StringBuilder mergedText = new StringBuilder();
        int lastCenterY = -1;
        int lastHeight = 0;
        double confSum = 0;
        int lowConfCount = 0;

        for (TextBlockDto b : mergedBlocks) {
            int centerY = b.getY() + (b.getHeight() / 2);
            int tol = Math.max(18, (int) (Math.max(b.getHeight(), lastHeight) * 0.65));
            if (mergedText.length() > 0) {
                if (lastCenterY >= 0 && Math.abs(centerY - lastCenterY) > tol) {
                    mergedText.append("\n");
                } else {
                    mergedText.append(" ");
                }
            }
            mergedText.append(b.getText());
            lastCenterY = centerY;
            lastHeight = b.getHeight();
            confSum += b.getConfidence();
            if (b.getConfidence() < ocrProperties.getLowConfidenceThreshold()) {
                lowConfCount++;
            }
        }

        Set<String> seenLines = new LinkedHashSet<>(Arrays.asList(mergedText.toString().split("\\r?\\n")));
        for (String sLine : sectorLines) {
            String trimmed = sLine.trim();
            if (!trimmed.isEmpty()) {
                seenLines.add(trimmed);
            }
        }
        for (OcrPageDto p : allPasses) {
            if (p.getText() == null) continue;
            for (String line : p.getText().split("\\r?\\n")) {
                String trimmed = line.trim();
                if (!trimmed.isEmpty()) {
                    seenLines.add(trimmed);
                }
            }
        }

        String finalPageText = String.join("\n", seenLines).trim();
        double maxPassConf = Math.max(pass1.getConfidence(), pass2.getConfidence());
        if (pass3 != null) {
            maxPassConf = Math.max(maxPassConf, pass3.getConfidence());
        }
        double finalConf = !mergedBlocks.isEmpty()
                ? Math.round((confSum / mergedBlocks.size()) * 100.0) / 100.0
                : maxPassConf;

        // Low-Confidence (< 65%) or Very Sparse (< 20 chars) Recovery Pass using Deskew + Adaptive Local Contrast
        boolean sparseText = finalPageText.replaceAll("\\s+", "").length() < 20;
        if (finalConf < 65.0 || sparseText) {
            log.info("Page {} initial OCR confidence is {}% (chars={}). Running fast deskew + adaptive contrast recovery pass...",
                    pageNum, finalConf, finalPageText.length());
            try {
                BufferedImage deskewedAdaptive = imagePreProcessor.deskewAndAdaptiveEnhance(originalImage);
                String recoveryLang = sparseText ? resolveFallbackBilingualLanguage(dataPath, primaryLang) : primaryLang;
                Tesseract tessRecovery = createTesseractInstance(dataPath, recoveryLang, ITessAPI.TessPageSegMode.PSM_AUTO);
                OcrPageDto recoveryPass = runSinglePass(tessRecovery, deskewedAdaptive, pageNum);
                if (recoveryPass.getText() != null && !recoveryPass.getText().isBlank()) {
                    for (String rLine : recoveryPass.getText().split("\\r?\\n")) {
                        String trimmed = rLine.trim();
                        if (!trimmed.isEmpty()) {
                            seenLines.add(trimmed);
                        }
                    }
                    finalPageText = String.join("\n", seenLines).trim();
                }
                if (recoveryPass.getConfidence() > finalConf) {
                    double boosted = Math.round(((finalConf * 0.4) + (recoveryPass.getConfidence() * 0.6)) * 100.0) / 100.0;
                    warnings.add("Low-confidence recovery pass (deskew + adaptive contrast) improved confidence from "
                            + finalConf + "% to " + Math.max(boosted, recoveryPass.getConfidence()) + "%.");
                    finalConf = Math.max(boosted, recoveryPass.getConfidence());
                } else {
                    warnings.add("Executed deskew + adaptive contrast recovery pass for low-confidence scan (" + finalConf + "%).");
                }
            } catch (Exception ex) {
                log.warn("Low-confidence recovery pass failed on page {}: {}", pageNum, ex.getMessage());
            }
        }

        if (lowConfCount > 0 && !mergedBlocks.isEmpty()) {
            double ratio = (double) lowConfCount / mergedBlocks.size();
            if (ratio > 0.35) {
                warnings.add("Page " + pageNum + ": " + lowConfCount + " words have confidence below "
                        + ocrProperties.getLowConfidenceThreshold() + "%");
            }
        }

        OcrPageDto finalPage = new OcrPageDto();
        finalPage.setPageNumber(pageNum);
        finalPage.setText(finalPageText);
        finalPage.setConfidence(finalConf);
        finalPage.setBlocks(mergedBlocks);
        return finalPage;
    }

    private List<String> runCropOcrLines(Path dataPath, String language, int pageSegMode, BufferedImage cropImage) {
        List<String> lines = new ArrayList<>();
        try {
            Tesseract tess = createTesseractInstance(dataPath, language, pageSegMode);
            String text = tess.doOCR(cropImage);
            if (text != null) {
                for (String line : text.split("\\r?\\n")) {
                    if (!line.isBlank()) {
                        lines.add(line.trim());
                    }
                }
            }
        } catch (Exception e) {
            log.debug("Sector crop OCR exception: {}", e.getMessage());
        }
        return lines;
    }

    private List<TextBlockDto> mergeBlockList(List<TextBlockDto> candidates) {
        List<TextBlockDto> result = new ArrayList<>();
        if (candidates == null) return result;
        for (TextBlockDto candidate : candidates) {
            if (candidate == null || candidate.getText() == null || candidate.getText().isBlank()) continue;
            // Ignore 0-confidence pure-symbol noise
            if (candidate.getConfidence() < 15.0 && !candidate.getText().matches(".*[0-9].*")) {
                continue;
            }
            int matchIdx = findOverlappingBlock(result, candidate);
            if (matchIdx < 0) {
                result.add(candidate);
            } else {
                TextBlockDto existing = result.get(matchIdx);
                // Prefer higher confidence or numeric/alphanumeric token over garbled token
                boolean candidateHasDigits = candidate.getText().matches(".*\\d{2,}.*");
                boolean existingHasDigits = existing.getText().matches(".*\\d{2,}.*");
                if ((candidateHasDigits && !existingHasDigits) || candidate.getConfidence() > existing.getConfidence() + 5.0) {
                    result.set(matchIdx, candidate);
                }
            }
        }
        return result;
    }

    private int findOverlappingBlock(List<TextBlockDto> existingList, TextBlockDto candidate) {
        int cx = candidate.getX() + (candidate.getWidth() / 2);
        int cy = candidate.getY() + (candidate.getHeight() / 2);
        for (int i = 0; i < existingList.size(); i++) {
            TextBlockDto ex = existingList.get(i);
            int exCx = ex.getX() + (ex.getWidth() / 2);
            int exCy = ex.getY() + (ex.getHeight() / 2);
            if (Math.abs(cx - exCx) < Math.max(25, Math.min(ex.getWidth(), candidate.getWidth()) / 2)
                    && Math.abs(cy - exCy) < Math.max(18, Math.min(ex.getHeight(), candidate.getHeight()) / 2)) {
                return i;
            }
        }
        return -1;
    }

    private OcrPageDto runSinglePass(Tesseract tesseract, BufferedImage image, int pageNum) {
        OcrPageDto pageDto = new OcrPageDto();
        pageDto.setPageNumber(pageNum);

        try {
            List<Word> words = tesseract.getWords(image, ITessAPI.TessPageIteratorLevel.RIL_WORD);
            List<TextBlockDto> blocks = new ArrayList<>();
            StringBuilder textBuilder = new StringBuilder();
            double wordConfidenceSum = 0;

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
            }

            int validWordCount = blocks.size();
            double pageConfidence = validWordCount > 0 ? (wordConfidenceSum / validWordCount) : 0.0;
            pageConfidence = Math.round(pageConfidence * 100.0) / 100.0;

            String fullPageText = textBuilder.toString().trim();
            if (fullPageText.isEmpty()) {
                try {
                    String directOcr = tesseract.doOCR(image);
                    if (directOcr != null && !directOcr.isBlank()) {
                        fullPageText = directOcr.trim();
                    }
                } catch (Exception e) {
                    log.debug("Direct fallback OCR exception: {}", e.getMessage());
                }
            }

            pageDto.setText(fullPageText);
            pageDto.setConfidence(pageConfidence);
            pageDto.setBlocks(blocks);
            return pageDto;
        } catch (Exception e) {
            log.error("Failed to OCR page {}: {}", pageNum, e.getMessage(), e);
            pageDto.setText("");
            pageDto.setConfidence(0.0);
            pageDto.setBlocks(new ArrayList<>());
            return pageDto;
        }
    }
}
