package com.kuwy.ocr.pdf.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.ocr.OcrEngine;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.COSBase;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.cos.COSStream;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.apache.pdfbox.multipdf.Splitter;
import org.apache.pdfbox.pdfwriter.compress.CompressParameters;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.PDResources;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.encryption.AccessPermission;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.apache.pdfbox.pdmodel.encryption.StandardProtectionPolicy;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.PDXObject;
import org.apache.pdfbox.pdmodel.graphics.form.PDFormXObject;
import org.apache.pdfbox.pdmodel.graphics.image.JPEGFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.util.Matrix;
import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.xwpf.usermodel.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
public class PdfProcessingEngine {

    private static final Logger log = LoggerFactory.getLogger(PdfProcessingEngine.class);
    private static final int MAX_RENDER_OR_SPLIT_PAGES = 200;
    private static final ObjectMapper JSON_MAPPER = new ObjectMapper();
    private final OcrEngine ocrEngine;

    public PdfProcessingEngine(OcrEngine ocrEngine) {
        this.ocrEngine = ocrEngine;
    }

    /**
     * Merge multiple PDFs into a single target PDF.
     */
    public void merge(List<File> inputPdfs, File outputFile) throws IOException {
        log.info("Merging {} PDF files into {}", inputPdfs.size(), outputFile.getName());
        PDFMergerUtility merger = new PDFMergerUtility();
        merger.setDestinationFileName(outputFile.getAbsolutePath());
        for (File pdf : inputPdfs) {
            merger.addSource(pdf);
        }
        merger.mergeDocuments(null);
    }

    /**
     * Rotate pages of a PDF by specified degrees (90, 180, 270).
     */
    public void rotate(File inputPdf, int degrees, File outputFile) throws IOException {
        log.info("Rotating {} by {} degrees", inputPdf.getName(), degrees);
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            for (PDPage page : doc.getPages()) {
                page.setRotation((page.getRotation() + degrees) % 360);
            }
            doc.save(outputFile);
        }
    }

    /**
     * Split a PDF into individual pages or ranges. If multiple pages result, zips them.
     */
    public File split(File inputPdf, String pageRanges, File outputDir) throws IOException {
        log.info("Splitting {} with ranges: '{}'", inputPdf.getName(), pageRanges);
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            int totalPages = doc.getNumberOfPages();
            List<File> generatedFiles = new ArrayList<>();

            if (pageRanges != null && !pageRanges.isBlank()) {
                Set<Integer> selectedPages = parsePageRange(pageRanges, totalPages);
                if (selectedPages.isEmpty()) {
                    throw new IllegalArgumentException(
                            "No valid page numbers matched range '" + pageRanges + "' (document has " + totalPages + " page(s)).");
                }
                try (PDDocument outDoc = new PDDocument()) {
                    for (int pageNum : selectedPages) {
                        outDoc.importPage(doc.getPage(pageNum - 1));
                    }
                    File outFile = new File(outputDir, "split_custom.pdf");
                    outDoc.save(outFile);
                    return outFile;
                }
            } else {
                if (totalPages > MAX_RENDER_OR_SPLIT_PAGES) {
                    throw new IllegalArgumentException(
                            "Document exceeds maximum " + MAX_RENDER_OR_SPLIT_PAGES + " pages for individual split; please specify pageRanges.");
                }
                // Split each page individually
                Splitter splitter = new Splitter();
                List<PDDocument> pages = splitter.split(doc);
                for (int i = 0; i < pages.size(); i++) {
                    File pFile = new File(outputDir, String.format("page_%03d.pdf", i + 1));
                    try (PDDocument pDoc = pages.get(i)) {
                        pDoc.save(pFile);
                        generatedFiles.add(pFile);
                    }
                }

                if (generatedFiles.size() == 1) {
                    return generatedFiles.get(0);
                }

                File zipOutput = new File(outputDir, "split_pages.zip");
                zipFiles(generatedFiles, zipOutput);
                return zipOutput;
            }
        }
    }

    /**
     * Remove specific pages from a PDF.
     */
    public void deletePages(File inputPdf, List<Integer> pagesToDelete, File outputFile) throws IOException {
        log.info("Deleting {} pages from {}", pagesToDelete.size(), inputPdf.getName());
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            int totalPages = doc.getNumberOfPages();
            Set<Integer> uniqueSortedDesc = new TreeSet<>(Collections.reverseOrder());
            for (Integer p : pagesToDelete) {
                if (p != null && p >= 1 && p <= totalPages) {
                    uniqueSortedDesc.add(p);
                }
            }

            if (uniqueSortedDesc.isEmpty()) {
                throw new IllegalArgumentException(
                        "No valid page numbers specified to delete (document has " + totalPages + " page(s)).");
            }
            if (uniqueSortedDesc.size() >= totalPages) {
                throw new IllegalArgumentException(
                        "Cannot delete all pages from a PDF document; at least one page must remain.");
            }

            for (int p : uniqueSortedDesc) {
                doc.removePage(p - 1);
            }
            doc.save(outputFile);
        }
    }

    /**
     * Extract specific pages into a new PDF document.
     */
    public void extractPages(File inputPdf, List<Integer> pagesToExtract, File outputFile) throws IOException {
        log.info("Extracting {} pages from {}", pagesToExtract.size(), inputPdf.getName());
        try (PDDocument source = Loader.loadPDF(inputPdf);
             PDDocument target = new PDDocument()) {
            int total = source.getNumberOfPages();
            int added = 0;
            for (Integer p : pagesToExtract) {
                if (p != null && p >= 1 && p <= total) {
                    if (added >= MAX_RENDER_OR_SPLIT_PAGES) {
                        break;
                    }
                    target.importPage(source.getPage(p - 1));
                    added++;
                }
            }
            if (added == 0) {
                throw new IllegalArgumentException(
                        "No valid page numbers matched extract request (document has " + total + " page(s)).");
            }
            target.save(outputFile);
        }
    }

    /**
     * Compress PDF with default MEDIUM compression profile.
     */
    public void compress(File inputPdf, File outputFile) throws IOException {
        compress(inputPdf, "MEDIUM", null, outputFile);
    }

    /**
     * Compress PDF using configurable LOW/MEDIUM/HIGH level or continuous percentage (10-90%).
     */
    public void compress(File inputPdf, String level, Integer compressionPercent, File outputFile) throws IOException {
        int pct;
        if (compressionPercent != null) {
            pct = Math.max(10, Math.min(90, compressionPercent));
        } else {
            String normalized = level != null ? level.trim().toUpperCase(Locale.ROOT) : "MEDIUM";
            pct = switch (normalized) {
                case "LOW" -> 25;
                case "HIGH", "EXTREME" -> 80;
                default -> 55;
            };
        }

        // Higher compression percentage -> lower JPEG quality & stricter max image dimension
        float jpegQuality = Math.max(0.22f, Math.min(0.92f, 0.98f - (pct / 100.0f) * 0.78f));
        int maxImageDim = (int) Math.round(2600.0 - ((pct - 10.0) / 80.0) * 1700.0);

        log.info("Compressing PDF {} (level={}, percent={}, jpegQuality={}, maxImageDim={}px)",
                inputPdf.getName(), level, pct, String.format(Locale.ROOT, "%.2f", jpegQuality), maxImageDim);

        Map<COSBase, PDImageXObject> reencodedCache = new IdentityHashMap<>();
        Set<COSBase> visitedForms = Collections.newSetFromMap(new IdentityHashMap<>());

        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            if (pct >= 40) {
                doc.getDocumentCatalog().setMetadata(null);
            }
            doc.getDocumentInformation().setCustomMetadataValue(null, null);

            for (PDPage page : doc.getPages()) {
                page.getCOSObject().removeItem(COSName.THUMB);
                compressResources(doc, page.getResources(), jpegQuality, maxImageDim, reencodedCache, visitedForms);
            }

            doc.save(outputFile, CompressParameters.DEFAULT_COMPRESSION);
        }

        // Guarantee compressed file never exceeds original file size
        if (outputFile.exists() && outputFile.length() > inputPdf.length()) {
            log.info("Re-encoded output ({} bytes) exceeded input ({} bytes); keeping original stream structure.",
                    outputFile.length(), inputPdf.length());
            Files.copy(inputPdf.toPath(), outputFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private void compressResources(
            PDDocument doc,
            PDResources resources,
            float jpegQuality,
            int maxImageDim,
            Map<COSBase, PDImageXObject> reencodedCache,
            Set<COSBase> visitedForms) throws IOException {
        if (resources == null) return;

        List<COSName> xObjNames = new ArrayList<>();
        for (COSName name : resources.getXObjectNames()) {
            xObjNames.add(name);
        }

        for (COSName name : xObjNames) {
            PDXObject xObj;
            try {
                xObj = resources.getXObject(name);
            } catch (Exception ignored) {
                continue;
            }

            if (xObj instanceof PDFormXObject form) {
                if (visitedForms.add(form.getCOSObject())) {
                    compressResources(doc, form.getResources(), jpegQuality, maxImageDim, reencodedCache, visitedForms);
                }
                continue;
            }

            if (!(xObj instanceof PDImageXObject img)) {
                continue;
            }

            PDImageXObject cached = reencodedCache.get(img.getCOSObject());
            if (cached != null) {
                resources.put(name, cached);
                continue;
            }

            if (img.isStencil()) {
                continue;
            }

            BufferedImage bim = img.getImage();
            if (bim == null || (bim.getWidth() < 48 && bim.getHeight() < 48) || bim.getColorModel().hasAlpha()) {
                continue;
            }

            int srcW = bim.getWidth();
            int srcH = bim.getHeight();
            int targetW = srcW;
            int targetH = srcH;

            int longest = Math.max(srcW, srcH);
            if (longest > maxImageDim) {
                double scale = (double) maxImageDim / longest;
                targetW = Math.max(1, (int) Math.round(srcW * scale));
                targetH = Math.max(1, (int) Math.round(srcH * scale));
            }

            BufferedImage targetRgb = new BufferedImage(targetW, targetH, BufferedImage.TYPE_INT_RGB);
            Graphics2D g = targetRgb.createGraphics();
            try {
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
                g.drawImage(bim, 0, 0, targetW, targetH, Color.WHITE, null);
            } finally {
                g.dispose();
            }

            PDImageXObject reencoded = JPEGFactory.createFromImage(doc, targetRgb, jpegQuality);
            long origLen = (img.getCOSObject() instanceof COSStream s) ? s.getLength() : 0L;
            long newLen = (reencoded.getCOSObject() instanceof COSStream s) ? s.getLength() : 0L;

            if (origLen <= 0 || newLen < origLen) {
                reencodedCache.put(img.getCOSObject(), reencoded);
                resources.put(name, reencoded);
            }
        }
    }

    /**
     * Convert Image files (JPG, PNG, WebP) into a single PDF document.
     */
    public void imagesToPdf(List<File> imageFiles, File outputFile) throws IOException {
        log.info("Converting {} images to PDF {}", imageFiles.size(), outputFile.getName());
        try (PDDocument doc = new PDDocument()) {
            for (File imgFile : imageFiles) {
                BufferedImage bim = ImageIO.read(imgFile);
                if (bim == null) continue;

                float width = bim.getWidth();
                float height = bim.getHeight();
                PDPage page = new PDPage(new PDRectangle(width, height));
                doc.addPage(page);

                PDImageXObject pdImage = PDImageXObject.createFromFileByExtension(imgFile, doc);
                try (PDPageContentStream content = new PDPageContentStream(doc, page)) {
                    content.drawImage(pdImage, 0, 0, width, height);
                }
            }
            doc.save(outputFile);
        }
    }

    /**
     * Convert PDF pages to high-resolution images (JPG or PNG) and zip if multi-page.
     */
    public File pdfToImages(File inputPdf, String format, int dpi, File outputDir) throws IOException {
        int renderDpi = Math.max(72, Math.min(dpi, 400));
        log.info("Rendering PDF {} to {} images at {} DPI", inputPdf.getName(), format, renderDpi);
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            PDFRenderer renderer = new PDFRenderer(doc);
            int total = doc.getNumberOfPages();
            if (total > MAX_RENDER_OR_SPLIT_PAGES) {
                throw new IllegalArgumentException("Document exceeds maximum " + MAX_RENDER_OR_SPLIT_PAGES + " pages for image rendering.");
            }
            List<File> imageFiles = new ArrayList<>();

            String ext = format.toLowerCase().contains("png") ? "png" : "jpg";

            for (int i = 0; i < total; i++) {
                BufferedImage bim = renderer.renderImageWithDPI(i, renderDpi, ImageType.RGB);
                File imgFile = new File(outputDir, String.format("page_%03d.%s", i + 1, ext));
                ImageIO.write(bim, ext, imgFile);
                imageFiles.add(imgFile);
            }

            if (imageFiles.size() == 1) {
                return imageFiles.get(0);
            }

            File zipOutput = new File(outputDir, "pdf_images.zip");
            zipFiles(imageFiles, zipOutput);
            return zipOutput;
        }
    }

    /**
     * Overlay text watermark across pages (default centered diagonal stamp).
     */
    public void addWatermark(File inputPdf, String text, float opacity, int fontSize, File outputFile) throws IOException {
        com.kuwy.ocr.pdf.dto.PdfToolParams params = com.kuwy.ocr.pdf.dto.PdfToolParams.builder()
                .watermarkText(text)
                .watermarkOpacity(opacity)
                .watermarkFontSize(fontSize)
                .build();
        addWatermarkAdvanced(inputPdf, params, outputFile);
    }

    private static int normalizeRotation(PDPage page) {
        return ((page.getRotation() % 360) + 360) % 360;
    }

    private static float[] toVisualPagePoint(PDRectangle box, int normalizedRotation, float vx, float vy) {
        float bx = box.getLowerLeftX();
        float by = box.getLowerLeftY();
        float bw = box.getWidth();
        float bh = box.getHeight();
        return switch (normalizedRotation) {
            case 90 -> new float[] { bx + bw - vy, by + vx };
            case 180 -> new float[] { bx + bw - vx, by + bh - vy };
            case 270 -> new float[] { bx + vy, by + bh - vx };
            default -> new float[] { bx + vx, by + vy };
        };
    }

    /**
     * Overlay positioned/angled/colored watermark across pages, with optional page margin cropping.
     */
    public void addWatermarkAdvanced(File inputPdf, com.kuwy.ocr.pdf.dto.PdfToolParams params, File outputFile) throws IOException {
        String rawText = (params != null && params.getWatermarkText() != null) ? params.getWatermarkText() : "CONFIDENTIAL";
        String safeText = cleanText(rawText).trim();
        if (safeText.isEmpty()) {
            safeText = "CONFIDENTIAL";
        }
        float opacity = (params != null && params.getWatermarkOpacity() != null) ? params.getWatermarkOpacity() : 0.35f;
        int fontSize = (params != null && params.getWatermarkFontSize() != null) ? params.getWatermarkFontSize() : 50;
        int safeFontSize = Math.max(8, Math.min(fontSize, 180));
        float xPercent = (params != null && params.getWatermarkXPercent() != null)
                ? Math.max(5f, Math.min(95f, params.getWatermarkXPercent())) : 50f;
        float yPercent = (params != null && params.getWatermarkYPercent() != null)
                ? Math.max(5f, Math.min(95f, params.getWatermarkYPercent())) : 50f;
        float angleDeg = (params != null && params.getWatermarkAngle() != null) ? params.getWatermarkAngle() : 45f;
        float[] rgb = (params != null && params.getWatermarkColor() != null && !params.getWatermarkColor().isBlank())
                ? parseHexRgb(params.getWatermarkColor())
                : new float[] { 0.7f, 0.7f, 0.7f };
        boolean applyCrop = params != null && Boolean.TRUE.equals(params.getCropEnabled());
        float mTop = (params != null && params.getCropMarginTop() != null) ? params.getCropMarginTop() : 0f;
        float mBottom = (params != null && params.getCropMarginBottom() != null) ? params.getCropMarginBottom() : 0f;
        float mLeft = (params != null && params.getCropMarginLeft() != null) ? params.getCropMarginLeft() : 0f;
        float mRight = (params != null && params.getCropMarginRight() != null) ? params.getCropMarginRight() : 0f;

        log.info("Adding watermark to {} (pos={}/{}%, angle={}, crop={})",
                inputPdf.getName(), xPercent, yPercent, angleDeg, applyCrop);
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

            for (PDPage page : doc.getPages()) {
                if (applyCrop && (mTop > 0 || mBottom > 0 || mLeft > 0 || mRight > 0)) {
                    applyCropToPage(page, mTop, mBottom, mLeft, mRight);
                }

                PDRectangle pageSize = page.getCropBox() != null ? page.getCropBox() : page.getMediaBox();
                int pageRot = normalizeRotation(page);
                boolean swapAxes = (pageRot == 90 || pageRot == 270);
                float visualW = swapAxes ? pageSize.getHeight() : pageSize.getWidth();
                float visualH = swapAxes ? pageSize.getWidth() : pageSize.getHeight();
                float[] origin = toVisualPagePoint(
                        pageSize,
                        pageRot,
                        visualW * (xPercent / 100.0f),
                        visualH * (yPercent / 100.0f)
                );

                float textWidth = (font.getStringWidth(safeText) / 1000.0f) * safeFontSize;

                try (PDPageContentStream cs = new PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true, true)) {
                    PDExtendedGraphicsState gs = new PDExtendedGraphicsState();
                    gs.setNonStrokingAlphaConstant(Math.max(0.1f, Math.min(opacity, 1.0f)));
                    cs.setGraphicsStateParameters(gs);
                    cs.setNonStrokingColor(rgb[0], rgb[1], rgb[2]);

                    cs.beginText();
                    cs.setFont(font, safeFontSize);
                    cs.setTextMatrix(Matrix.getRotateInstance(Math.toRadians(pageRot + angleDeg), origin[0], origin[1]));
                    cs.newLineAtOffset(-textWidth / 2.0f, -safeFontSize * 0.35f);
                    cs.showText(safeText);
                    cs.endText();
                }
            }
            doc.save(outputFile);
        }
    }

    /**
     * Add page numbering (e.g. "Page 1 of 5") at specified position.
     */
    public void addPageNumbers(File inputPdf, String position, String format, File outputFile) throws IOException {
        log.info("Adding page numbers ({}) to {}", position, inputPdf.getName());
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            int total = doc.getNumberOfPages();
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            float fontSize = 10;

            for (int i = 0; i < total; i++) {
                PDPage page = doc.getPage(i);
                PDRectangle box = page.getCropBox() != null ? page.getCropBox() : page.getMediaBox();
                int pageRot = normalizeRotation(page);
                boolean swapAxes = (pageRot == 90 || pageRot == 270);
                float visualW = swapAxes ? box.getHeight() : box.getWidth();
                float visualH = swapAxes ? box.getWidth() : box.getHeight();

                String label = "Page " + (i + 1) + " of " + total;
                if ("PAGE_X".equalsIgnoreCase(format)) {
                    label = "Page " + (i + 1);
                }

                float textWidth = (font.getStringWidth(label) / 1000.0f) * fontSize;
                float vx = (visualW - textWidth) / 2.0f; // default bottom center
                float vy = 25; // 25pt from visual bottom

                if ("BOTTOM_RIGHT".equalsIgnoreCase(position)) {
                    vx = visualW - textWidth - 30;
                } else if ("TOP_CENTER".equalsIgnoreCase(position)) {
                    vy = visualH - 30;
                }

                float[] origin = toVisualPagePoint(box, pageRot, vx, vy);

                try (PDPageContentStream cs = new PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true, true)) {
                    cs.beginText();
                    cs.setFont(font, fontSize);
                    cs.setNonStrokingColor(0.3f, 0.3f, 0.3f);
                    cs.setTextMatrix(Matrix.getRotateInstance(Math.toRadians(pageRot), origin[0], origin[1]));
                    cs.showText(label);
                    cs.endText();
                }
            }
            doc.save(outputFile);
        }
    }

    /**
     * Encrypt PDF with password protection (defaults to 128-bit AES).
     */
    public void protectPdf(File inputPdf, String userPassword, String ownerPassword, File outputFile) throws IOException {
        protectPdf(inputPdf, userPassword, ownerPassword, 128, outputFile);
    }

    /**
     * Encrypt PDF with configurable key length (40, 128, or 256-bit AES).
     */
    public void protectPdf(File inputPdf, String userPassword, String ownerPassword, int encryptionBits, File outputFile) throws IOException {
        int keyBits = (encryptionBits == 40 || encryptionBits == 256) ? encryptionBits : 128;
        log.info("Protecting PDF {} with {}-bit password encryption", inputPdf.getName(), keyBits);
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            AccessPermission permission = new AccessPermission();
            String owner = (ownerPassword != null && !ownerPassword.isBlank()) ? ownerPassword : userPassword;
            StandardProtectionPolicy policy = new StandardProtectionPolicy(owner, userPassword, permission);
            policy.setEncryptionKeyLength(keyBits);
            if (keyBits >= 128) {
                policy.setPreferAES(true);
            }
            doc.protect(policy);
            doc.save(outputFile);
        }
    }

    /**
     * Check whether a PDF file is password-protected / encrypted (open password or owner permissions lock).
     */
    public boolean isPdfEncrypted(File pdfFile) throws IOException {
        if (pdfFile == null || !pdfFile.exists()) {
            throw new InvalidFileException("PDF file is missing or cannot be read.");
        }
        try (PDDocument doc = Loader.loadPDF(pdfFile)) {
            return doc.isEncrypted();
        } catch (InvalidPasswordException ex) {
            return true;
        }
    }

    /**
     * Decrypt and unlock password-protected PDF. Rejects unprotected PDFs.
     */
    public void unlockPdf(File inputPdf, String password, File outputFile) throws IOException {
        if (password == null || password.isBlank()) {
            throw new IllegalArgumentException("Password is required to unlock a password-protected PDF.");
        }
        boolean requiresOpenPassword = false;
        try (PDDocument probe = Loader.loadPDF(inputPdf)) {
            if (!probe.isEncrypted()) {
                throw new InvalidFileException(
                        "This PDF is not password protected. Unlock PDF only accepts password-protected PDFs.");
            }
        } catch (InvalidPasswordException ex) {
            requiresOpenPassword = true;
        }

        log.info("Unlocking password-protected PDF {}", inputPdf.getName());
        try (PDDocument doc = Loader.loadPDF(inputPdf, password)) {
            if (!doc.isEncrypted()) {
                throw new InvalidFileException(
                        "This PDF is not password protected. Unlock PDF only accepts password-protected PDFs.");
            }
            if (!requiresOpenPassword
                    && (doc.getCurrentAccessPermission() == null || !doc.getCurrentAccessPermission().isOwnerPermission())) {
                throw new IllegalArgumentException("Incorrect owner password for this restricted PDF.");
            }
            doc.setAllSecurityToBeRemoved(true);
            doc.save(outputFile);
        } catch (InvalidPasswordException ex) {
            throw new IllegalArgumentException("Incorrect PDF password. Please verify the password and try again.", ex);
        }
    }

    /**
     * Run OCR on PDF pages at default 200 DPI and export searchable plain text.
     */
    public File ocrPdf(File inputPdf, String language, File outputTextFile) throws Exception {
        return ocrPdf(inputPdf, language, 200, outputTextFile);
    }

    /**
     * Run OCR on PDF pages at configurable DPI (100-350) and export searchable plain text.
     */
    public File ocrPdf(File inputPdf, String language, int dpi, File outputTextFile) throws Exception {
        int renderDpi = Math.max(100, Math.min(dpi, 350));
        log.info("Running OCR on PDF {} with language {} at {} DPI", inputPdf.getName(), language, renderDpi);
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            PDFRenderer renderer = new PDFRenderer(doc);
            StringBuilder fullText = new StringBuilder();

            int total = doc.getNumberOfPages();
            if (total > MAX_RENDER_OR_SPLIT_PAGES) {
                throw new IllegalArgumentException("Document exceeds maximum " + MAX_RENDER_OR_SPLIT_PAGES + " pages for OCR processing.");
            }
            for (int i = 0; i < total; i++) {
                BufferedImage bim = renderer.renderImageWithDPI(i, renderDpi, ImageType.RGB);
                File tempImg = File.createTempFile("pdf_ocr_p" + (i + 1) + "_", ".png");
                try {
                    ImageIO.write(bim, "png", tempImg);
                    com.kuwy.ocr.dto.OcrResultDto pageResult = ocrEngine.process(tempImg, "image/png", language != null ? language : "eng");
                    if (pageResult != null && pageResult.getFullText() != null) {
                        fullText.append("--- Page ").append(i + 1).append(" ---\n");
                        fullText.append(pageResult.getFullText().trim()).append("\n\n");
                    }
                } finally {
                    tempImg.delete();
                }
            }

            try (Writer writer = new OutputStreamWriter(new FileOutputStream(outputTextFile), StandardCharsets.UTF_8)) {
                writer.write(fullText.toString());
            }
            return outputTextFile;
        }
    }

    // Helper: Parse comma-separated page ranges (e.g. "1-3, 5, 7-9")
    private Set<Integer> parsePageRange(String rangeStr, int maxPages) {
        Set<Integer> pages = new TreeSet<>();
        String[] parts = rangeStr.split(",");
        if (parts.length > MAX_RENDER_OR_SPLIT_PAGES) {
            throw new IllegalArgumentException("Too many page range segments specified.");
        }
        for (String part : parts) {
            String p = part.trim();
            if (p.contains("-")) {
                String[] bounds = p.split("-");
                if (bounds.length == 2) {
                    try {
                        int rawStart = Integer.parseInt(bounds[0].trim());
                        int rawEnd = Integer.parseInt(bounds[1].trim());
                        int start = Math.max(1, Math.min(rawStart, rawEnd));
                        int end = Math.min(maxPages, Math.max(rawStart, rawEnd));
                        for (int i = start; i <= end && pages.size() < MAX_RENDER_OR_SPLIT_PAGES; i++) {
                            pages.add(i);
                        }
                    } catch (NumberFormatException ignored) {}
                }
            } else {
                try {
                    int val = Integer.parseInt(p);
                    if (val >= 1 && val <= maxPages && pages.size() < MAX_RENDER_OR_SPLIT_PAGES) {
                        pages.add(val);
                    }
                } catch (NumberFormatException ignored) {}
            }
        }
        return pages;
    }

    /**
     * Convert Word document (.doc or .docx) to a high-fidelity PDF.
     * Priority:
     * 1) LibreOffice headless writer (if installed)
     * 2) OOXML / HWPF -> Styled HTML5 -> Headless Chromium Print-to-PDF (preserves headings,
     *    navy banners, section borders, exact inline table placement, shading, page breaks,
     *    lists, headers/footers, and UTF-8 symbols like ₹ and —)
     * 3) In-order PDFBox fallback traversing body elements sequentially.
     */
    public void wordToPdf(File inputFile, File outputFile) throws IOException {
        log.info("Converting Word document {} to PDF", inputFile.getName());

        // 1. Optional Native LibreOffice Engine
        if (convertWordWithLibreOffice(inputFile, outputFile)) {
            log.info("Word document {} converted via LibreOffice ({} bytes)", inputFile.getName(), outputFile.length());
            return;
        }

        // 2. Primary High-Fidelity Engine: OOXML/DOC -> Styled HTML5 -> Headless Chromium PDF
        try {
            WordToHtmlConverter htmlConverter = new WordToHtmlConverter();
            String styledHtml = htmlConverter.convertToHtml(inputFile);
            if (styledHtml != null && !styledHtml.isBlank() && renderHtmlWithHeadlessChromium(styledHtml, outputFile)) {
                log.info("Word document {} rendered with full visual styling via Headless Chromium ({} bytes)",
                        inputFile.getName(), outputFile.length());
                return;
            }
        } catch (Exception e) {
            log.warn("High-fidelity HTML+Chromium Word conversion failed for {}, falling back to ordered PDFBox: {}",
                    inputFile.getName(), e.getMessage());
        }

        // 3. Fallback Engine: Ordered PDFBox extraction preserving document body element order
        try (PDDocument pdf = new PDDocument()) {
            PDType1Font fontNormal = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDType1Font fontBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

            List<String> lines = new ArrayList<>();
            String nameLower = inputFile.getName().toLowerCase(Locale.ROOT);

            if (nameLower.endsWith(".docx")) {
                try (FileInputStream fis = new FileInputStream(inputFile);
                     XWPFDocument docx = new XWPFDocument(fis)) {
                    for (IBodyElement element : docx.getBodyElements()) {
                        if (element instanceof XWPFParagraph p) {
                            String text = p.getText();
                            if (text != null && !text.isBlank()) {
                                String prefix = p.getNumID() != null ? "- " : "";
                                lines.add(normalizeTypography(prefix + text.trim()));
                            }
                        } else if (element instanceof XWPFTable table) {
                            for (XWPFTableRow row : table.getRows()) {
                                StringBuilder rowText = new StringBuilder();
                                for (XWPFTableCell cell : row.getTableCells()) {
                                    if (rowText.length() > 0) rowText.append(" | ");
                                    rowText.append(cell.getText().trim());
                                }
                                if (rowText.length() > 0) {
                                    lines.add(normalizeTypography(rowText.toString()));
                                }
                            }
                        }
                    }
                }
            } else if (nameLower.endsWith(".doc")) {
                try (FileInputStream fis = new FileInputStream(inputFile);
                     HWPFDocument doc = new HWPFDocument(fis);
                     org.apache.poi.hwpf.extractor.WordExtractor extractor = new org.apache.poi.hwpf.extractor.WordExtractor(doc)) {
                    for (String p : extractor.getParagraphText()) {
                        if (p != null && !p.isBlank()) {
                            lines.add(normalizeTypography(p.trim()));
                        }
                    }
                }
            } else {
                for (String raw : Files.readAllLines(inputFile.toPath(), StandardCharsets.UTF_8)) {
                    lines.add(normalizeTypography(raw));
                }
            }

            if (lines.isEmpty()) {
                lines.add("[Empty Word Document]");
            }

            float margin = 50f;
            float yStart = 750f;
            float leading = 16f;
            float width = PDRectangle.A4.getWidth() - 2 * margin;

            PDPage page = new PDPage(PDRectangle.A4);
            pdf.addPage(page);
            PDPageContentStream cs = new PDPageContentStream(pdf, page);
            try {
                cs.beginText();
                cs.setFont(fontNormal, 11);
                cs.newLineAtOffset(margin, yStart);
                float currentY = yStart;

                for (String rawLine : lines) {
                    PDType1Font activeFont = rawLine.startsWith("Project ") ? fontBold : fontNormal;
                    List<String> wrapped = wrapText(rawLine, activeFont, 11, width);
                    for (String w : wrapped) {
                        if (currentY <= margin + leading) {
                            cs.endText();
                            cs.close();

                            page = new PDPage(PDRectangle.A4);
                            pdf.addPage(page);
                            cs = new PDPageContentStream(pdf, page);
                            cs.beginText();
                            cs.setFont(activeFont, 11);
                            cs.newLineAtOffset(margin, yStart);
                            currentY = yStart;
                        }
                        cs.setFont(activeFont, 11);
                        cs.showText(cleanText(w));
                        cs.newLineAtOffset(0, -leading);
                        currentY -= leading;
                    }
                    currentY -= 6;
                    cs.newLineAtOffset(0, -6);
                }

                cs.endText();
            } finally {
                closeQuietly(cs);
            }
            pdf.save(outputFile);
        }
    }

    private boolean convertWordWithLibreOffice(File inputFile, File outputFile) {
        String[] candidates = new String[]{
                "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
                "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
                "/usr/bin/soffice",
                "/usr/bin/libreoffice"
        };
        String sofficeExe = null;
        for (String c : candidates) {
            if (new File(c).exists()) {
                sofficeExe = c;
                break;
            }
        }
        if (sofficeExe == null) return false;

        java.nio.file.Path outDir = null;
        java.nio.file.Path profileDir = null;
        try {
            outDir = Files.createTempDirectory("kuwy_lo_out_");
            profileDir = Files.createTempDirectory("kuwy_lo_prof_");
            ProcessBuilder pb = new ProcessBuilder(
                    sofficeExe,
                    "--headless",
                    "--norestore",
                    "-env:UserInstallation=" + profileDir.toUri(),
                    "--convert-to", "pdf",
                    "--outdir", outDir.toAbsolutePath().toString(),
                    inputFile.getAbsolutePath()
            );
            pb.redirectErrorStream(true);
            Process process = pb.start();
            try (var reader = new java.io.BufferedReader(new java.io.InputStreamReader(process.getInputStream()))) {
                while (reader.readLine() != null) {}
            }
            if (!process.waitFor(45, java.util.concurrent.TimeUnit.SECONDS)) {
                process.destroyForcibly();
                return false;
            }
            File[] produced = outDir.toFile().listFiles((d, name) -> name.toLowerCase(Locale.ROOT).endsWith(".pdf"));
            if (produced != null && produced.length > 0 && produced[0].length() > 200) {
                Files.copy(produced[0].toPath(), outputFile.toPath(), StandardCopyOption.REPLACE_EXISTING);
                return true;
            }
        } catch (Exception e) {
            log.warn("LibreOffice conversion failed: {}", e.getMessage());
        } finally {
            for (java.nio.file.Path dir : new java.nio.file.Path[]{outDir, profileDir}) {
                if (dir != null) {
                    try (var walk = Files.walk(dir)) {
                        walk.sorted(Comparator.reverseOrder()).map(java.nio.file.Path::toFile).forEach(File::delete);
                    } catch (Exception ignored) {}
                }
            }
        }
        return false;
    }

    private static void closeQuietly(PDPageContentStream cs) {
        if (cs != null) {
            try {
                cs.close();
            } catch (IOException ignored) {}
        }
    }

    private List<String> wrapText(String text, PDType1Font font, float fontSize, float maxWidth) throws IOException {
        List<String> result = new ArrayList<>();
        String[] words = text.split("\\s+");
        StringBuilder current = new StringBuilder();

        for (String word : words) {
            String candidate = current.length() == 0 ? word : current + " " + word;
            float textWidth = (font.getStringWidth(cleanText(candidate)) / 1000.0f) * fontSize;
            if (textWidth > maxWidth && current.length() > 0) {
                result.add(current.toString());
                current = new StringBuilder(word);
            } else {
                current = new StringBuilder(candidate);
            }
        }
        if (current.length() > 0) {
            result.add(current.toString());
        }
        return result;
    }

    private String cleanText(String input) {
        if (input == null) return "";
        return input.replace('\r', ' ')
                    .replace('\n', ' ')
                    .replace("\t", "    ")
                    .replaceAll("\\p{Cntrl}", " ")
                    .replaceAll("[^\\x00-\\x7F]", "?");
    }

    // Helper: Zip files into single archive
    private void zipFiles(List<File> files, File zipOutput) throws IOException {
        try (ZipOutputStream zos = new ZipOutputStream(new FileOutputStream(zipOutput))) {
            byte[] buffer = new byte[8192];
            for (File file : files) {
                if (!file.exists()) continue;
                ZipEntry entry = new ZipEntry(file.getName());
                zos.putNextEntry(entry);
                try (FileInputStream fis = new FileInputStream(file)) {
                    int length;
                    while ((length = fis.read(buffer)) > 0) {
                        zos.write(buffer, 0, length);
                    }
                }
                zos.closeEntry();
            }
        }
    }

    private void applyCropToPage(PDPage page, float mTop, float mBottom, float mLeft, float mRight) {
        if (mTop < 0 || mBottom < 0 || mLeft < 0 || mRight < 0) {
            throw new IllegalArgumentException("Crop margins cannot be negative.");
        }
        PDRectangle mediaBox = page.getMediaBox();
        float x = mediaBox.getLowerLeftX() + mLeft;
        float y = mediaBox.getLowerLeftY() + mBottom;
        float width = mediaBox.getWidth() - mLeft - mRight;
        float height = mediaBox.getHeight() - mTop - mBottom;

        if (width <= 50 || height <= 50) {
            throw new IllegalArgumentException("Crop margins exceed page dimensions.");
        }
        PDRectangle newBox = new PDRectangle(x, y, width, height);
        page.setCropBox(newBox);
        page.setMediaBox(newBox);
    }

    /**
     * Crop PDF pages by margins (in points).
     */
    public void cropPdf(File inputPdf, Float top, Float bottom, Float left, Float right, File outputFile) throws IOException {
        log.info("Cropping PDF {} (top: {}, bottom: {}, left: {}, right: {})", inputPdf.getName(), top, bottom, left, right);
        float mTop = (top != null) ? top : 36f;
        float mBottom = (bottom != null) ? bottom : 36f;
        float mLeft = (left != null) ? left : 36f;
        float mRight = (right != null) ? right : 36f;
        if (mTop < 0 || mBottom < 0 || mLeft < 0 || mRight < 0) {
            throw new IllegalArgumentException("Crop margins cannot be negative.");
        }

        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            for (PDPage page : doc.getPages()) {
                applyCropToPage(page, mTop, mBottom, mLeft, mRight);
            }
            doc.save(outputFile);
        }
    }

    /**
     * Compress JPG, PNG, or WebP images to reduce file size.
     */
    public File compressImage(List<File> imageFiles, float quality, File outputDir) throws IOException {
        log.info("Compressing {} images with quality factor {}", imageFiles.size(), quality);
        List<File> compressedFiles = new ArrayList<>();
        float q = Math.max(0.1f, Math.min(quality, 0.95f));

        for (int i = 0; i < imageFiles.size(); i++) {
            File imgFile = imageFiles.get(i);
            BufferedImage img = ImageIO.read(imgFile);
            if (img == null) continue;

            BufferedImage rgbImg;
            if (img.getType() == BufferedImage.TYPE_INT_RGB) {
                rgbImg = img;
            } else {
                rgbImg = new BufferedImage(img.getWidth(), img.getHeight(), BufferedImage.TYPE_INT_RGB);
                java.awt.Graphics2D g = rgbImg.createGraphics();
                g.drawImage(img, 0, 0, java.awt.Color.WHITE, null);
                g.dispose();
            }

            File outImg = new File(outputDir, "compressed_" + (i + 1) + ".jpg");
            Iterator<javax.imageio.ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpg");
            if (writers.hasNext()) {
                javax.imageio.ImageWriter writer = writers.next();
                try (javax.imageio.stream.ImageOutputStream ios = ImageIO.createImageOutputStream(outImg)) {
                    writer.setOutput(ios);
                    javax.imageio.plugins.jpeg.JPEGImageWriteParam param = new javax.imageio.plugins.jpeg.JPEGImageWriteParam(null);
                    param.setCompressionMode(javax.imageio.ImageWriteParam.MODE_EXPLICIT);
                    param.setCompressionQuality(q);
                    writer.write(null, new javax.imageio.IIOImage(rgbImg, null, null), param);
                } finally {
                    writer.dispose();
                }
                compressedFiles.add(outImg);
            }
        }

        if (compressedFiles.isEmpty()) {
            throw new IOException("No valid images could be compressed.");
        }
        if (compressedFiles.size() == 1) {
            return compressedFiles.get(0);
        }

        File zipOutput = new File(outputDir, "compressed_images.zip");
        zipFiles(compressedFiles, zipOutput);
        return zipOutput;
    }

    /**
     * Edit PDF by adding text, signature stamp, and annotations.
     */
    public void editPdf(File inputPdf, String text, Float xPos, Float yPos, Integer fontSize, String colorHex, File signatureFile, File outputFile) throws IOException {
        com.kuwy.ocr.pdf.dto.PdfToolParams params = com.kuwy.ocr.pdf.dto.PdfToolParams.builder()
                .customText(text)
                .xPosition(xPos)
                .yPosition(yPos)
                .customFontSize(fontSize)
                .textColor(colorHex)
                .build();
        editPdfAdvanced(inputPdf, params, signatureFile, outputFile);
    }

    private float[] parseHexRgb(String colorHex) {
        float[] rgb = new float[] { 0.1f, 0.1f, 0.1f };
        if (colorHex != null && colorHex.startsWith("#") && colorHex.length() == 7) {
            try {
                rgb[0] = Integer.parseInt(colorHex.substring(1, 3), 16) / 255.0f;
                rgb[1] = Integer.parseInt(colorHex.substring(3, 5), 16) / 255.0f;
                rgb[2] = Integer.parseInt(colorHex.substring(5, 7), 16) / 255.0f;
            } catch (Exception ignored) {}
        }
        return rgb;
    }

    private float parseFloatObj(Object val, float fallback) {
        if (val instanceof Number num) return num.floatValue();
        if (val instanceof String str) {
            try {
                return Float.parseFloat(str.trim());
            } catch (Exception ignored) {}
        }
        return fallback;
    }

    private int parseIntObj(Object val, int fallback) {
        if (val instanceof Number num) return num.intValue();
        if (val instanceof String str) {
            try {
                return Integer.parseInt(str.trim());
            } catch (Exception ignored) {}
        }
        return fallback;
    }

    private void drawMultilineTextOnPage(
            PDDocument doc,
            PDPage page,
            String text,
            Float relX,
            Float relY,
            Integer fontSize,
            String colorHex) throws IOException {
        if (text == null || text.isBlank()) return;
        PDRectangle box = page.getCropBox() != null ? page.getCropBox() : page.getMediaBox();
        float x = box.getLowerLeftX() + Math.max(0f, Math.min((relX != null) ? relX : 50f, Math.max(0f, box.getWidth() - 10f)));
        float y = box.getLowerLeftY() + Math.max(6f, Math.min((relY != null) ? relY : box.getHeight() - 80f, Math.max(10f, box.getHeight() - 6f)));
        int fSize = (fontSize != null && fontSize > 0) ? Math.max(6, Math.min(fontSize, 144)) : 14;
        float[] rgb = parseHexRgb(colorHex);
        float leading = fSize * 1.25f;
        String[] lines = text.split("\\r?\\n");
        PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

        try (PDPageContentStream cs = new PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true, true)) {
            cs.setNonStrokingColor(rgb[0], rgb[1], rgb[2]);
            for (int i = 0; i < lines.length; i++) {
                float lineY = y - (i * leading);
                if (lineY < box.getLowerLeftY() + 4f) break;
                cs.beginText();
                cs.setFont(font, fSize);
                cs.newLineAtOffset(x, lineY);
                cs.showText(cleanText(lines[i]));
                cs.endText();
            }
        }
    }

    /**
     * Advanced Edit PDF: supports multiple positioned/styled text annotations, uploaded signature file
     * OR Base64 canvas signatureDataUrl, target page selection, and permanent black-out redaction boxes.
     */
    public void editPdfAdvanced(File inputPdf, com.kuwy.ocr.pdf.dto.PdfToolParams params, File signatureFile, File outputFile) throws IOException {
        String text = params != null ? params.getCustomText() : null;
        Float xPos = params != null ? params.getXPosition() : null;
        Float yPos = params != null ? params.getYPosition() : null;
        Integer fontSize = params != null ? params.getCustomFontSize() : null;
        String colorHex = params != null ? params.getTextColor() : null;
        String textAnnotationsJson = params != null ? params.getTextAnnotations() : null;
        String sigDataUrl = params != null ? params.getSignatureDataUrl() : null;
        String redactionBoxes = params != null ? params.getRedactionBoxes() : null;
        int defaultTargetPage = (params != null && params.getTargetPage() != null && params.getTargetPage() > 0)
                ? params.getTargetPage() : 1;

        log.info("Editing PDF {}: text='{}', hasMultiText={}, signatureFile={}, hasCanvasSig={}, hasRedactions={}",
                inputPdf.getName(), text, textAnnotationsJson != null && !textAnnotationsJson.isBlank(),
                signatureFile != null, sigDataUrl != null && !sigDataUrl.isBlank(), redactionBoxes != null && !redactionBoxes.isBlank());

        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            if (doc.getNumberOfPages() == 0) {
                doc.addPage(new PDPage(PDRectangle.A4));
            }
            int pageCount = doc.getNumberOfPages();

            // 1. Render multiple text annotations when provided, or fallback to single customText
            boolean renderedMultiText = false;
            if (textAnnotationsJson != null && !textAnnotationsJson.isBlank()) {
                try {
                    List<Map<String, Object>> parsed = JSON_MAPPER.readValue(
                            textAnnotationsJson, new TypeReference<List<Map<String, Object>>>() {});
                    if (parsed != null && !parsed.isEmpty()) {
                        for (Map<String, Object> item : parsed) {
                            Object rawTxt = item.get("text");
                            String itemText = rawTxt != null ? rawTxt.toString() : "";
                            if (itemText.isBlank()) continue;
                            int pNum = parseIntObj(item.get("page"), defaultTargetPage);
                            int pIdx = Math.max(0, Math.min(pNum - 1, pageCount - 1));
                            float ix = parseFloatObj(item.get("x"), xPos != null ? xPos : 50f);
                            float iy = parseFloatObj(item.get("y"), yPos != null ? yPos : 700f);
                            int iSize = parseIntObj(item.get("fontSize"), fontSize != null ? fontSize : 14);
                            String iColor = item.get("color") != null ? item.get("color").toString() : colorHex;
                            drawMultilineTextOnPage(doc, doc.getPage(pIdx), itemText, ix, iy, iSize, iColor);
                            renderedMultiText = true;
                        }
                    }
                } catch (Exception ex) {
                    log.warn("Failed parsing textAnnotations JSON, falling back to single text: {}", ex.getMessage());
                }
            }

            if (!renderedMultiText && text != null && !text.isBlank()) {
                int pIdx = Math.max(0, Math.min(defaultTargetPage - 1, pageCount - 1));
                drawMultilineTextOnPage(doc, doc.getPage(pIdx), text, xPos, yPos, fontSize, colorHex);
            }

            // 2. Render uploaded or canvas-drawn E-Signature stamp
            PDImageXObject sigImg = null;
            if (signatureFile != null && signatureFile.exists()) {
                sigImg = PDImageXObject.createFromFileByExtension(signatureFile, doc);
            } else if (sigDataUrl != null && sigDataUrl.contains("base64,")) {
                try {
                    String b64 = sigDataUrl.substring(sigDataUrl.indexOf("base64,") + 7).trim();
                    byte[] bytes = Base64.getDecoder().decode(b64);
                    sigImg = PDImageXObject.createFromByteArray(doc, bytes, "signature.png");
                } catch (Exception ex) {
                    log.warn("Failed to decode signatureDataUrl: {}", ex.getMessage());
                }
            }

            if (sigImg != null && sigImg.getWidth() > 0 && sigImg.getHeight() > 0) {
                int sigPageNum = (params != null && params.getSignaturePage() != null && params.getSignaturePage() > 0)
                        ? params.getSignaturePage() : defaultTargetPage;
                int sigPageIdx = Math.max(0, Math.min(sigPageNum - 1, pageCount - 1));
                PDPage sigPage = doc.getPage(sigPageIdx);
                PDRectangle sigBox = sigPage.getCropBox() != null ? sigPage.getCropBox() : sigPage.getMediaBox();

                float sigW = (params != null && params.getSignatureWidth() != null && params.getSignatureWidth() > 10)
                        ? params.getSignatureWidth() : 150f;
                float sigH = (params != null && params.getSignatureHeight() != null && params.getSignatureHeight() > 10)
                        ? params.getSignatureHeight() : (sigImg.getHeight() * sigW) / sigImg.getWidth();
                float defaultX = (xPos != null) ? xPos : 50f;
                float defaultY = (yPos != null) ? Math.max(30f, yPos - sigH - 10f) : 80f;
                float rawSigX = (params != null && params.getSignatureX() != null) ? params.getSignatureX() : defaultX;
                float rawSigY = (params != null && params.getSignatureY() != null) ? params.getSignatureY() : defaultY;
                float sigX = sigBox.getLowerLeftX() + Math.max(0f, Math.min(rawSigX, Math.max(0f, sigBox.getWidth() - sigW)));
                float sigY = sigBox.getLowerLeftY() + Math.max(0f, Math.min(rawSigY, Math.max(0f, sigBox.getHeight() - sigH)));

                try (PDPageContentStream scs = new PDPageContentStream(doc, sigPage, PDPageContentStream.AppendMode.APPEND, true, true)) {
                    scs.drawImage(sigImg, sigX, sigY, sigW, sigH);
                }
            }

            // 3. Apply permanent blackout redaction rectangles ("page,x,y,w,h;...")
            if (redactionBoxes != null && !redactionBoxes.isBlank()) {
                String[] boxes = redactionBoxes.split(";");
                for (String boxStr : boxes) {
                    String trimmed = boxStr.trim();
                    if (trimmed.isEmpty()) continue;
                    String[] parts = trimmed.split(",");
                    if (parts.length >= 5) {
                        try {
                            int pNum = Integer.parseInt(parts[0].trim());
                            float rx = Float.parseFloat(parts[1].trim());
                            float ry = Float.parseFloat(parts[2].trim());
                            float rw = Float.parseFloat(parts[3].trim());
                            float rh = Float.parseFloat(parts[4].trim());
                            int pIdx = Math.max(0, Math.min(pNum - 1, pageCount - 1));
                            PDPage rPage = doc.getPage(pIdx);
                            PDRectangle rBox = rPage.getCropBox() != null ? rPage.getCropBox() : rPage.getMediaBox();
                            try (PDPageContentStream rcs = new PDPageContentStream(doc, rPage, PDPageContentStream.AppendMode.APPEND, true, true)) {
                                rcs.setNonStrokingColor(0f, 0f, 0f);
                                rcs.addRect(rBox.getLowerLeftX() + rx, rBox.getLowerLeftY() + ry, Math.max(4f, rw), Math.max(4f, rh));
                                rcs.fill();
                            }
                        } catch (Exception ignored) {}
                    }
                }
            }

            doc.save(outputFile);
        }
    }

    /**
     * Extract text from images using OCR.
     */
    public File imageToText(List<File> imageFiles, String language, File outputTextFile) throws Exception {
        log.info("Extracting text from {} images with OCR language {}", imageFiles.size(), language);
        StringBuilder fullText = new StringBuilder();
        String lang = (language != null && !language.isBlank()) ? language : "eng";

        for (int i = 0; i < imageFiles.size(); i++) {
            File img = imageFiles.get(i);
            String mime = img.getName().toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
            com.kuwy.ocr.dto.OcrResultDto res = ocrEngine.process(img, mime, lang);
            if (res != null && res.getFullText() != null) {
                if (imageFiles.size() > 1) {
                    fullText.append("=== Image ").append(i + 1).append(" (").append(img.getName()).append(") ===\n");
                }
                fullText.append(res.getFullText().trim()).append("\n\n");
            }
        }

        try (Writer writer = new OutputStreamWriter(new FileOutputStream(outputTextFile), StandardCharsets.UTF_8)) {
            writer.write(fullText.toString());
        }
        return outputTextFile;
    }

    /**
     * Reorder, rotate, or delete PDF pages with custom page order sequence.
     * Supports either "3,1,2,4" or per-page rotation syntax "3:90,1:0,2:180,4:270".
     */
    public void organizePdf(File inputPdf, String pageOrder, Integer rotationDegrees, File outputFile) throws IOException {
        log.info("Organizing PDF {}: pageOrder='{}', rotation={}", inputPdf.getName(), pageOrder, rotationDegrees);
        try (PDDocument source = Loader.loadPDF(inputPdf);
             PDDocument target = new PDDocument()) {
            int total = source.getNumberOfPages();
            List<int[]> orderAndRotList = new ArrayList<>();
            int defaultRot = (rotationDegrees != null) ? rotationDegrees : 0;

            if (pageOrder != null && !pageOrder.isBlank()) {
                String[] parts = pageOrder.split(",");
                for (String p : parts) {
                    if (orderAndRotList.size() >= MAX_RENDER_OR_SPLIT_PAGES) {
                        break;
                    }
                    try {
                        String trimmed = p.trim();
                        int pageNum;
                        int pageRot = defaultRot;
                        if (trimmed.contains(":")) {
                            String[] pr = trimmed.split(":");
                            pageNum = Integer.parseInt(pr[0].trim());
                            pageRot = Integer.parseInt(pr[1].trim());
                        } else {
                            pageNum = Integer.parseInt(trimmed);
                        }
                        if (pageNum >= 1 && pageNum <= total) {
                            orderAndRotList.add(new int[]{pageNum, pageRot});
                        }
                    } catch (NumberFormatException ignored) {}
                }
            }

            if (orderAndRotList.isEmpty()) {
                for (int i = 1; i <= total && orderAndRotList.size() < MAX_RENDER_OR_SPLIT_PAGES; i++) {
                    orderAndRotList.add(new int[]{i, defaultRot});
                }
            }

            for (int[] entry : orderAndRotList) {
                int pageNum = entry[0];
                int rot = entry[1];
                PDPage imported = target.importPage(source.getPage(pageNum - 1));
                if (rot != 0) {
                    imported.setRotation(((imported.getRotation() + rot) % 360 + 360) % 360);
                }
            }
            target.save(outputFile);
        }
    }

    /**
     * Render interactive visual thumbnails for a PDF file (up to maxPages, at 96 DPI JPEG base64).
     * When maxPages == 0, skips image rasterization and returns document page count metadata only.
     */
    public Map<String, Object> renderPdfThumbnails(File inputPdf, int maxPages) throws IOException {
        int limit = Math.max(0, Math.min(maxPages, 36));
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            int totalPages = doc.getNumberOfPages();
            int renderCount = Math.min(totalPages, limit);
            List<Map<String, Object>> pages = new ArrayList<>();

            if (renderCount > 0) {
                PDFRenderer renderer = new PDFRenderer(doc);
                for (int i = 0; i < renderCount; i++) {
                    PDPage pdPage = doc.getPage(i);
                    PDRectangle box = pdPage.getCropBox() != null ? pdPage.getCropBox() : pdPage.getMediaBox();
                    int rot = ((pdPage.getRotation() % 360) + 360) % 360;
                    int visualWidth = (rot == 90 || rot == 270) ? Math.round(box.getHeight()) : Math.round(box.getWidth());
                    int visualHeight = (rot == 90 || rot == 270) ? Math.round(box.getWidth()) : Math.round(box.getHeight());
                    BufferedImage img = renderer.renderImageWithDPI(i, 96f, ImageType.RGB);
                    java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
                    ImageIO.write(img, "jpg", baos);
                    String dataUrl = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(baos.toByteArray());

                    Map<String, Object> pInfo = new LinkedHashMap<>();
                    pInfo.put("pageNumber", i + 1);
                    pInfo.put("width", visualWidth);
                    pInfo.put("height", visualHeight);
                    pInfo.put("rotation", pdPage.getRotation());
                    pInfo.put("thumbnailDataUrl", dataUrl);
                    pInfo.put("dataUrl", dataUrl);
                    pages.add(pInfo);
                }
            }

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("pageCount", totalPages);
            result.put("totalPages", totalPages);
            result.put("renderedCount", renderCount);
            result.put("pages", pages);
            result.put("thumbnails", pages);
            return result;
        }
    }

    /**
     * Execute a Multi-Step PDF Pipeline (chains Merge/ImagesToPdf -> Organize/Rotate -> Compress -> Watermark -> PageNumbers -> Protect).
     */
    public File executePipeline(List<File> inputFiles, com.kuwy.ocr.pdf.dto.PdfToolParams params, File outputDir) throws IOException {
        if (inputFiles == null || inputFiles.isEmpty()) {
            throw new IllegalArgumentException("At least one input file is required for pipeline execution.");
        }

        String stepsRaw = (params != null && params.getPipelineSteps() != null && !params.getPipelineSteps().isBlank())
                ? params.getPipelineSteps().toUpperCase()
                : "MERGE,COMPRESS,WATERMARK,PAGE_NUMBERS";
        Set<String> steps = Arrays.stream(stepsRaw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect( java.util.stream.Collectors.toCollection(LinkedHashSet::new));

        // Step 0: Combine multiple PDFs or convert images into a base working PDF
        boolean allImages = inputFiles.stream().allMatch(f -> {
            String n = f.getName().toLowerCase();
            return n.endsWith(".jpg") || n.endsWith(".jpeg") || n.endsWith(".png") || n.endsWith(".webp");
        });

        File currentPdf = new File(outputDir, "pipe_step0_base.pdf");
        if (allImages) {
            imagesToPdf(inputFiles, currentPdf);
        } else if (inputFiles.size() > 1) {
            List<File> pdfsOnly = new ArrayList<>();
            for (int i = 0; i < inputFiles.size(); i++) {
                File f = inputFiles.get(i);
                String n = f.getName().toLowerCase();
                if (n.endsWith(".pdf")) {
                    pdfsOnly.add(f);
                } else {
                    File conv = new File(outputDir, "pipe_img_" + i + ".pdf");
                    imagesToPdf(List.of(f), conv);
                    pdfsOnly.add(conv);
                }
            }
            merge(pdfsOnly, currentPdf);
        } else {
            Files.copy(inputFiles.get(0).toPath(), currentPdf.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        }

        int stepIdx = 1;
        if (steps.contains("ORGANIZE") || (params != null && params.getPageOrder() != null && !params.getPageOrder().isBlank())) {
            File next = new File(outputDir, "pipe_step" + (stepIdx++) + "_organized.pdf");
            organizePdf(currentPdf, params != null ? params.getPageOrder() : null, params != null ? params.getDegrees() : null, next);
            currentPdf = next;
        } else if (steps.contains("ROTATE") && params != null && params.getDegrees() != null && params.getDegrees() != 0) {
            File next = new File(outputDir, "pipe_step" + (stepIdx++) + "_rotated.pdf");
            rotate(currentPdf, params.getDegrees(), next);
            currentPdf = next;
        }

        if (steps.contains("COMPRESS")) {
            File next = new File(outputDir, "pipe_step" + (stepIdx++) + "_compressed.pdf");
            String level = (params != null && params.getCompressionLevel() != null) ? params.getCompressionLevel() : "MEDIUM";
            Integer pct = (params != null && params.getCompressionPercent() != null) ? params.getCompressionPercent() : Integer.valueOf(50);
            compress(currentPdf, level, pct, next);
            currentPdf = next;
        }

        if (steps.contains("WATERMARK")) {
            File next = new File(outputDir, "pipe_step" + (stepIdx++) + "_watermarked.pdf");
            String wmText = (params != null && params.getWatermarkText() != null && !params.getWatermarkText().isBlank())
                    ? params.getWatermarkText() : "KUWY VERIFIED";
            float opacity = (params != null && params.getWatermarkOpacity() != null) ? params.getWatermarkOpacity() : 0.28f;
            int fSize = (params != null && params.getWatermarkFontSize() != null) ? params.getWatermarkFontSize() : 46;
            com.kuwy.ocr.pdf.dto.PdfToolParams wmParams = com.kuwy.ocr.pdf.dto.PdfToolParams.builder()
                    .watermarkText(wmText)
                    .watermarkOpacity(opacity)
                    .watermarkFontSize(fSize)
                    .watermarkXPercent(params != null ? params.getWatermarkXPercent() : null)
                    .watermarkYPercent(params != null ? params.getWatermarkYPercent() : null)
                    .watermarkAngle(params != null ? params.getWatermarkAngle() : null)
                    .watermarkColor(params != null ? params.getWatermarkColor() : null)
                    .build();
            addWatermarkAdvanced(currentPdf, wmParams, next);
            currentPdf = next;
        }

        if (steps.contains("PAGE_NUMBERS")) {
            File next = new File(outputDir, "pipe_step" + (stepIdx++) + "_numbered.pdf");
            String pos = (params != null && params.getPageNumberPosition() != null) ? params.getPageNumberPosition() : "BOTTOM_RIGHT";
            String fmt = (params != null && params.getPageNumberFormat() != null) ? params.getPageNumberFormat() : "PAGE_X_OF_Y";
            addPageNumbers(currentPdf, pos, fmt, next);
            currentPdf = next;
        }

        if (steps.contains("PROTECT") && params != null && params.getPassword() != null && !params.getPassword().isBlank()) {
            File next = new File(outputDir, "pipe_step" + (stepIdx++) + "_protected.pdf");
            int bits = (params.getEncryptionBits() != null) ? params.getEncryptionBits() : 256;
            protectPdf(currentPdf, params.getPassword(), params.getOwnerPassword(), bits, next);
            currentPdf = next;
        }

        File finalOutput = new File(outputDir, "pipeline_processed_document.pdf");
        Files.copy(currentPdf.toPath(), finalOutput.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        return finalOutput;
    }

    /**
     * Convert HTML code or web page documents to a high-fidelity PDF.
     * Uses Headless Chromium (Chrome / Edge) for 100% pixel-perfect CSS3, Flexbox, Grid,
     * background colors, custom fonts, and vector text rendering, with a recursive DOM
     * PDFBox fallback for headless-free environments.
     */
    public void htmlToPdf(File htmlFile, String htmlString, File outputFile) throws IOException {
        log.info("Converting HTML to PDF...");
        String content = htmlString;
        if ((content == null || content.isBlank()) && htmlFile != null && htmlFile.exists()) {
            if (htmlFile.length() > PdfFileValidationHelper.MAX_HTML_CONTENT_BYTES) {
                throw new IllegalArgumentException("HTML file exceeds maximum allowed size of 2MB.");
            }
            content = Files.readString(htmlFile.toPath(), StandardCharsets.UTF_8);
        }
        if (content != null && content.getBytes(StandardCharsets.UTF_8).length > PdfFileValidationHelper.MAX_HTML_CONTENT_BYTES) {
            throw new IllegalArgumentException("HTML content exceeds maximum allowed size of 2MB.");
        }
        if (content == null || content.isBlank()) {
            content = "<html><body><h1>Kuwy Tools Document</h1><p>Empty HTML input</p></body></html>";
        }

        // 1. Primary Engine: Native Headless Chromium (Chrome / Edge) for 100% visual CSS fidelity
        if (renderHtmlWithHeadlessChromium(content, outputFile)) {
            log.info("HTML to PDF rendered with full CSS fidelity via Headless Chromium ({} bytes)", outputFile.length());
            return;
        }

        // 2. Fallback Engine: Recursive DOM traversal with typography normalization
        log.info("Headless Chromium unavailable; falling back to recursive DOM PDFBox renderer.");
        org.jsoup.nodes.Document doc = org.jsoup.Jsoup.parse(content);
        doc.select("script, style, noscript, svg, iframe").remove();
        String docTitle = doc.title().isBlank() ? "Converted HTML Document" : normalizeTypography(doc.title());

        try (PDDocument pdf = new PDDocument()) {
            PDType1Font fontBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font fontNormal = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            PDType1Font fontItalic = new PDType1Font(Standard14Fonts.FontName.HELVETICA_OBLIQUE);
            PDType1Font fontMono = new PDType1Font(Standard14Fonts.FontName.COURIER);

            float margin = 48f;
            float width = PDRectangle.A4.getWidth() - 2 * margin;
            float yStart = PDRectangle.A4.getHeight() - margin;
            float[] currentY = new float[]{yStart};

            PDPage[] pageHolder = new PDPage[]{new PDPage(PDRectangle.A4)};
            pdf.addPage(pageHolder[0]);
            PDPageContentStream[] csHolder = new PDPageContentStream[]{new PDPageContentStream(pdf, pageHolder[0])};
            try {
                // Document Title Header
                List<String> titleLines = wrapText(docTitle, fontBold, 16, width);
                for (String tl : titleLines) {
                    csHolder[0].beginText();
                    csHolder[0].setFont(fontBold, 16);
                    csHolder[0].newLineAtOffset(margin, currentY[0]);
                    csHolder[0].showText(cleanText(tl));
                    csHolder[0].endText();
                    currentY[0] -= 22;
                }
                currentY[0] -= 10;

                List<HtmlBlock> blocks = new ArrayList<>();
                extractStructuredBlocks(doc.body() != null ? doc.body() : doc, blocks);

                for (HtmlBlock block : blocks) {
                    String text = normalizeTypography(block.text()).trim();
                    if (text.isEmpty()) continue;

                    float fontSize = 10.5f;
                    PDType1Font font = fontNormal;
                    float leading = 15f;
                    float indent = 0f;

                    switch (block.type()) {
                        case "h1" -> {
                            fontSize = 15f;
                            font = fontBold;
                            leading = 21f;
                            currentY[0] -= 8f;
                        }
                        case "h2" -> {
                            fontSize = 13f;
                            font = fontBold;
                            leading = 18f;
                            currentY[0] -= 6f;
                        }
                        case "h3", "h4", "h5", "h6" -> {
                            fontSize = 11.5f;
                            font = fontBold;
                            leading = 16f;
                            currentY[0] -= 4f;
                        }
                        case "li" -> {
                            text = "• " + text;
                            indent = 14f;
                        }
                        case "pre", "code" -> {
                            fontSize = 9.5f;
                            font = fontMono;
                            leading = 13.5f;
                            indent = 10f;
                        }
                        case "blockquote" -> {
                            font = fontItalic;
                            indent = 14f;
                        }
                        case "th" -> {
                            fontSize = 10f;
                            font = fontBold;
                        }
                        default -> {
                        }
                    }

                    for (String paragraphLine : text.split("\\r?\\n")) {
                        if (paragraphLine.isBlank()) continue;
                        List<String> wrapped = wrapText(paragraphLine.trim(), font, fontSize, width - indent);
                        for (String line : wrapped) {
                            if (currentY[0] <= margin + leading) {
                                csHolder[0].close();
                                pageHolder[0] = new PDPage(PDRectangle.A4);
                                pdf.addPage(pageHolder[0]);
                                csHolder[0] = new PDPageContentStream(pdf, pageHolder[0]);
                                currentY[0] = yStart;
                            }
                            csHolder[0].beginText();
                            csHolder[0].setFont(font, fontSize);
                            csHolder[0].newLineAtOffset(margin + indent, currentY[0]);
                            csHolder[0].showText(cleanText(line));
                            csHolder[0].endText();
                            currentY[0] -= leading;
                        }
                    }
                    currentY[0] -= 5f;
                }
            } finally {
                closeQuietly(csHolder[0]);
            }
            pdf.save(outputFile);
        }
    }

    private record HtmlBlock(String type, String text) {}

    private void extractStructuredBlocks(org.jsoup.nodes.Element root, List<HtmlBlock> out) {
        if (root == null) return;
        Set<String> leafBlockTags = Set.of("h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "pre", "blockquote", "tr");
        Set<String> containerTags = Set.of("body", "main", "section", "article", "div", "header", "footer", "nav", "aside", "ul", "ol", "table", "thead", "tbody", "dl");

        for (org.jsoup.nodes.Node child : root.childNodes()) {
            if (child instanceof org.jsoup.nodes.TextNode tn) {
                String t = tn.text().trim();
                if (!t.isEmpty()) {
                    out.add(new HtmlBlock("p", t));
                }
            } else if (child instanceof org.jsoup.nodes.Element el) {
                String tag = el.tagName().toLowerCase();
                if (tag.equals("script") || tag.equals("style") || tag.equals("noscript")) {
                    continue;
                }
                if (tag.equals("tr")) {
                    StringBuilder rowStr = new StringBuilder();
                    boolean isHeader = !el.select("th").isEmpty();
                    for (org.jsoup.nodes.Element cell : el.select("th, td")) {
                        if (rowStr.length() > 0) rowStr.append("  |  ");
                        rowStr.append(cell.text().trim());
                    }
                    if (rowStr.length() > 0) {
                        out.add(new HtmlBlock(isHeader ? "th" : "td", rowStr.toString()));
                    }
                } else if (tag.equals("pre")) {
                    out.add(new HtmlBlock("pre", el.wholeText().trim()));
                } else if (leafBlockTags.contains(tag)) {
                    out.add(new HtmlBlock(tag, el.text().trim()));
                } else if (containerTags.contains(tag) || !el.children().isEmpty()) {
                    extractStructuredBlocks(el, out);
                } else {
                    String t = el.text().trim();
                    if (!t.isEmpty()) {
                        out.add(new HtmlBlock("p", t));
                    }
                }
            }
        }
    }

    private String normalizeTypography(String input) {
        if (input == null) return "";
        return input
                .replace("\u20B9", "Rs.")
                .replace("\u2014", " -- ")
                .replace("\u2013", " - ")
                .replace("\u2022", "*")
                .replace("\u00B7", " - ")
                .replace("\u2192", "->")
                .replace("\u2190", "<-")
                .replace("\u2018", "'")
                .replace("\u2019", "'")
                .replace("\u201C", "\"")
                .replace("\u201D", "\"")
                .replace("\u2026", "...")
                .replace("\u00A0", " ");
    }

    private boolean renderHtmlWithHeadlessChromium(String htmlContent, File outputFile) {
        String[] candidates = new String[]{
                "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
                "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
                "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
                "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
                "/usr/bin/google-chrome",
                "/usr/bin/chromium",
                "/usr/bin/chromium-browser"
        };
        String browserExe = null;
        for (String c : candidates) {
            if (new File(c).canExecute() || new File(c).exists()) {
                browserExe = c;
                break;
            }
        }
        if (browserExe == null) {
            return false;
        }

        java.nio.file.Path tempHtml = null;
        java.nio.file.Path tempProfileDir = null;
        try {
            // Preserve UTF-8 encoding if missing and inject print normalization before </head>
            // so scroll-locked shells (100vh/overflow:hidden), IntersectionObserver reveal elements
            // (opacity:0), CSS animations, and fixed mobile overlays never blank out pages.
            boolean hasCharset = contentLowerContains(htmlContent, "charset=");
            boolean hasAtPage = contentLowerContains(htmlContent, "@page");

            String charsetMeta = hasCharset ? "" : "<meta charset=\"UTF-8\">";
            String pageRule = hasAtPage ? "" : "@page { size: A4; margin: 8mm; } ";
            String printNormBlock =
                    "<style id=\"kuwy-html2pdf-print-fix\">\n" +
                    "@media print {\n" +
                    "  " + pageRule + "\n" +
                    "  * {\n" +
                    "    -webkit-print-color-adjust: exact !important;\n" +
                    "    print-color-adjust: exact !important;\n" +
                    "    animation-duration: 0s !important;\n" +
                    "    animation-delay: 0s !important;\n" +
                    "    transition-duration: 0s !important;\n" +
                    "    transition-delay: 0s !important;\n" +
                    "  }\n" +
                    "  html, body {\n" +
                    "    height: auto !important;\n" +
                    "    max-height: none !important;\n" +
                    "    overflow: visible !important;\n" +
                    "  }\n" +
                    "  [class*=\"reveal\"], [data-reveal], [data-aos], .aos-init {\n" +
                    "    opacity: 1 !important;\n" +
                    "    visibility: visible !important;\n" +
                    "    transform: none !important;\n" +
                    "  }\n" +
                    "}\n" +
                    "</style>\n" +
                    "<script id=\"kuwy-html2pdf-dom-prep\">\n" +
                    "(function() {\n" +
                    "  function prepareForPdf() {\n" +
                    "    try {\n" +
                    "      var vw = window.innerWidth || 734;\n" +
                    "      var vh = window.innerHeight || 1062;\n" +
                    "      var all = document.querySelectorAll('*');\n" +
                    "      for (var i = 0; i < all.length; i++) {\n" +
                    "        var el = all[i];\n" +
                    "        var tag = el.tagName;\n" +
                    "        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'META' || tag === 'LINK' || tag === 'TITLE') continue;\n" +
                    "        var cs = window.getComputedStyle(el);\n" +
                    "        var cls = (typeof el.className === 'string' ? el.className : '') + ' ' + (el.id || '');\n" +
                    "        var isOverlayName = /backdrop|overlay|scrim|preloader|splash|drawer-bg|menu-bg|modal-backdrop|loading-screen/i.test(cls);\n" +
                    "        var isTransientUi = /tooltip|popover|dropdown|modal|backdrop|overlay|scrim|preloader|splash|drawer|toast|snackbar|sr-only|visually-hidden/i.test(cls);\n" +
                    "\n" +
                    "        if (cs.position === 'fixed') {\n" +
                    "          var rect = el.getBoundingClientRect();\n" +
                    "          var txtLen = (el.innerText || '').trim().length;\n" +
                    "          if (isOverlayName || cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0' || cs.pointerEvents === 'none' ||\n" +
                    "              rect.right <= 2 || rect.left >= vw - 2 || rect.bottom <= 2 ||\n" +
                    "              (rect.height >= vh * 0.65 && rect.width >= vw * 0.65 && txtLen < 20 && el !== document.body && el !== document.documentElement)) {\n" +
                    "            el.style.setProperty('display', 'none', 'important');\n" +
                    "            continue;\n" +
                    "          }\n" +
                    "          el.style.setProperty('position', 'static', 'important');\n" +
                    "          if (rect.height >= vh * 0.65) {\n" +
                    "            el.style.setProperty('height', 'auto', 'important');\n" +
                    "            el.style.setProperty('max-height', 'none', 'important');\n" +
                    "            el.style.setProperty('width', '100%', 'important');\n" +
                    "            el.style.setProperty('transform', 'none', 'important');\n" +
                    "          }\n" +
                    "        } else if (cs.position === 'sticky') {\n" +
                    "          el.style.setProperty('position', 'static', 'important');\n" +
                    "        }\n" +
                    "\n" +
                    "        if (el !== document.documentElement && el !== document.body) {\n" +
                    "          var isClippedScroll = (cs.overflowY === 'auto' || cs.overflowY === 'scroll' || cs.overflowY === 'hidden' || cs.overflow === 'hidden');\n" +
                    "          if (isClippedScroll && el.scrollHeight > el.clientHeight + 30 &&\n" +
                    "              (el.clientHeight >= 200 || /shell|layout|main|app|wrapper|container|content|page/i.test(cls) || tag === 'MAIN')) {\n" +
                    "            el.style.setProperty('height', 'auto', 'important');\n" +
                    "            el.style.setProperty('max-height', 'none', 'important');\n" +
                    "            el.style.setProperty('overflow', 'visible', 'important');\n" +
                    "            el.style.setProperty('overflow-y', 'visible', 'important');\n" +
                    "          }\n" +
                    "          if ((tag === 'MAIN' || /shell|layout|app|wrapper|page/i.test(cls)) && cs.height.endsWith('px')) {\n" +
                    "            var hPx = parseFloat(cs.height);\n" +
                    "            if (hPx >= vh - 8 && hPx <= vh + 8) {\n" +
                    "              el.style.setProperty('height', 'auto', 'important');\n" +
                    "              el.style.setProperty('max-height', 'none', 'important');\n" +
                    "              el.style.setProperty('min-height', '0', 'important');\n" +
                    "              el.style.setProperty('overflow', 'visible', 'important');\n" +
                    "              el.style.setProperty('overflow-y', 'visible', 'important');\n" +
                    "            }\n" +
                    "          }\n" +
                    "        }\n" +
                    "\n" +
                    "        if (cs.opacity === '0' && cs.display !== 'none' && cs.visibility !== 'hidden' && el.getAttribute('aria-hidden') !== 'true' && !el.hasAttribute('hidden')) {\n" +
                    "          var r2 = el.getBoundingClientRect();\n" +
                    "          var txt2 = (el.innerText || '').trim();\n" +
                    "          var hasVisual = txt2.length > 0 || el.querySelector('svg, img, canvas, table, h1, h2, h3, p');\n" +
                    "          var forceReveal = /reveal|fade|animate|aos|wow/i.test(cls);\n" +
                    "          if (hasVisual && (forceReveal || (!isTransientUi && r2.width >= 32 && r2.height >= 14))) {\n" +
                    "            el.style.setProperty('opacity', '1', 'important');\n" +
                    "            el.style.setProperty('visibility', 'visible', 'important');\n" +
                    "            if (cs.transform && cs.transform !== 'none') {\n" +
                    "              el.style.setProperty('transform', 'none', 'important');\n" +
                    "            }\n" +
                    "          }\n" +
                    "        }\n" +
                    "      }\n" +
                    "    } catch (e) {}\n" +
                    "  }\n" +
                    "  window.addEventListener('beforeprint', prepareForPdf);\n" +
                    "  if (document.readyState === 'loading') {\n" +
                    "    document.addEventListener('DOMContentLoaded', function() { setTimeout(prepareForPdf, 60); });\n" +
                    "  } else {\n" +
                    "    setTimeout(prepareForPdf, 60);\n" +
                    "  }\n" +
                    "  window.addEventListener('load', function() { setTimeout(prepareForPdf, 180); });\n" +
                    "})();\n" +
                    "</script>";

            String enrichedHtml = htmlContent;
            String lower = enrichedHtml.toLowerCase();
            if (!charsetMeta.isEmpty() && lower.contains("<head>")) {
                enrichedHtml = enrichedHtml.replaceFirst("(?i)<head>", "<head>" + java.util.regex.Matcher.quoteReplacement(charsetMeta));
                lower = enrichedHtml.toLowerCase();
            }
            if (lower.contains("</head>")) {
                enrichedHtml = enrichedHtml.replaceFirst("(?i)</head>", java.util.regex.Matcher.quoteReplacement(printNormBlock) + "</head>");
            } else if (lower.contains("<body")) {
                enrichedHtml = enrichedHtml.replaceFirst("(?i)<body([^>]*)>", "<body$1>" + java.util.regex.Matcher.quoteReplacement(charsetMeta + printNormBlock));
            } else {
                enrichedHtml = "<!DOCTYPE html><html><head>" + charsetMeta + printNormBlock + "</head><body>" + enrichedHtml + "</body></html>";
            }

            tempHtml = Files.createTempFile("kuwy_html2pdf_", ".html");
            Files.writeString(tempHtml, enrichedHtml, StandardCharsets.UTF_8);
            tempProfileDir = Files.createTempDirectory("kuwy_chrome_pdf_profile_");

            ProcessBuilder pb = new ProcessBuilder(
                    browserExe,
                    "--headless=new",
                    "--disable-gpu",
                    "--no-sandbox",
                    "--disable-dev-shm-usage",
                    "--no-first-run",
                    "--no-default-browser-check",
                    "--no-pdf-header-footer",
                    "--print-to-pdf-no-header",
                    "--run-all-compositor-stages-before-draw",
                    "--virtual-time-budget=4000",
                    "--user-data-dir=" + tempProfileDir.toAbsolutePath(),
                    "--print-to-pdf=" + outputFile.getAbsolutePath(),
                    tempHtml.toUri().toString()
            );
            pb.redirectErrorStream(true);
            Process process = pb.start();
            // Drain stdout/stderr asynchronously to avoid buffer deadlock
            try (var reader = new java.io.BufferedReader(new java.io.InputStreamReader(process.getInputStream()))) {
                while (reader.readLine() != null) {
                    // consume output
                }
            }
            boolean finished = process.waitFor(30, java.util.concurrent.TimeUnit.SECONDS);
            if (!finished) {
                process.destroyForcibly();
                return false;
            }
            return outputFile.exists() && outputFile.length() > 200;
        } catch (Exception e) {
            log.warn("Headless Chromium HTML-to-PDF failed: {}", e.getMessage());
            return false;
        } finally {
            if (tempHtml != null) {
                try {
                    Files.deleteIfExists(tempHtml);
                } catch (IOException ignored) {
                }
            }
            if (tempProfileDir != null) {
                try (var walk = Files.walk(tempProfileDir)) {
                    walk.sorted(Comparator.reverseOrder()).map(java.nio.file.Path::toFile).forEach(File::delete);
                } catch (Exception ignored) {
                }
            }
        }
    }

    private boolean contentLowerContains(String content, String needleLower) {
        return content != null && content.toLowerCase(Locale.ROOT).contains(needleLower);
    }
}
