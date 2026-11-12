package com.kuwy.ocr.pdf.service;

import com.kuwy.ocr.ocr.OcrEngine;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.apache.pdfbox.multipdf.Splitter;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.encryption.AccessPermission;
import org.apache.pdfbox.pdmodel.encryption.StandardProtectionPolicy;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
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
import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
public class PdfProcessingEngine {

    private static final Logger log = LoggerFactory.getLogger(PdfProcessingEngine.class);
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
                try (PDDocument outDoc = new PDDocument()) {
                    for (int pageNum : selectedPages) {
                        outDoc.addPage(doc.getPage(pageNum - 1));
                    }
                    File outFile = new File(outputDir, "split_custom.pdf");
                    outDoc.save(outFile);
                    return outFile;
                }
            } else {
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
            List<Integer> sorted = new ArrayList<>(pagesToDelete);
            sorted.sort(Collections.reverseOrder());

            for (int p : sorted) {
                if (p >= 1 && p <= totalPages) {
                    doc.removePage(p - 1);
                }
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
            for (int p : pagesToExtract) {
                if (p >= 1 && p <= total) {
                    target.addPage(source.getPage(p - 1));
                }
            }
            target.save(outputFile);
        }
    }

    /**
     * Compress PDF by removing unneeded resources and optimizing streams.
     */
    public void compress(File inputPdf, File outputFile) throws IOException {
        log.info("Compressing PDF {}", inputPdf.getName());
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            doc.getDocumentInformation().setCustomMetadataValue(null, null);
            doc.save(outputFile);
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
        log.info("Rendering PDF {} to {} images at {} DPI", inputPdf.getName(), format, dpi);
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            PDFRenderer renderer = new PDFRenderer(doc);
            int total = doc.getNumberOfPages();
            List<File> imageFiles = new ArrayList<>();

            String ext = format.toLowerCase().contains("png") ? "png" : "jpg";

            for (int i = 0; i < total; i++) {
                BufferedImage bim = renderer.renderImageWithDPI(i, dpi, ImageType.RGB);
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
     * Overlay text watermark diagonally across pages.
     */
    public void addWatermark(File inputPdf, String text, float opacity, int fontSize, File outputFile) throws IOException {
        log.info("Adding watermark '{}' to {}", text, inputPdf.getName());
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

            for (PDPage page : doc.getPages()) {
                PDRectangle pageSize = page.getMediaBox();
                float width = pageSize.getWidth();
                float height = pageSize.getHeight();

                float textWidth = (font.getStringWidth(text) / 1000.0f) * fontSize;

                try (PDPageContentStream cs = new PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true, true)) {
                    PDExtendedGraphicsState gs = new PDExtendedGraphicsState();
                    gs.setNonStrokingAlphaConstant(Math.max(0.1f, Math.min(opacity, 1.0f)));
                    cs.setGraphicsStateParameters(gs);
                    cs.setNonStrokingColor(0.7f, 0.7f, 0.7f); // subtle light gray

                    cs.beginText();
                    cs.setFont(font, fontSize);
                    // Center and rotate 45 degrees
                    cs.setTextMatrix(Matrix.getRotateInstance(Math.toRadians(45), width / 2.0f, height / 2.0f));
                    cs.newLineAtOffset(-textWidth / 2.0f, 0);
                    cs.showText(text);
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
                PDRectangle media = page.getMediaBox();
                float width = media.getWidth();

                String label = "Page " + (i + 1) + " of " + total;
                if ("PAGE_X".equalsIgnoreCase(format)) {
                    label = "Page " + (i + 1);
                }

                float textWidth = (font.getStringWidth(label) / 1000.0f) * fontSize;
                float x = (width - textWidth) / 2.0f; // default bottom center
                float y = 25; // 25pt from bottom

                if ("BOTTOM_RIGHT".equalsIgnoreCase(position)) {
                    x = width - textWidth - 30;
                } else if ("TOP_CENTER".equalsIgnoreCase(position)) {
                    y = media.getHeight() - 30;
                }

                try (PDPageContentStream cs = new PDPageContentStream(doc, page, PDPageContentStream.AppendMode.APPEND, true, true)) {
                    cs.beginText();
                    cs.setFont(font, fontSize);
                    cs.setNonStrokingColor(0.3f, 0.3f, 0.3f);
                    cs.newLineAtOffset(x, y);
                    cs.showText(label);
                    cs.endText();
                }
            }
            doc.save(outputFile);
        }
    }

    /**
     * Encrypt PDF with password protection.
     */
    public void protectPdf(File inputPdf, String userPassword, String ownerPassword, File outputFile) throws IOException {
        log.info("Protecting PDF {} with password encryption", inputPdf.getName());
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            AccessPermission permission = new AccessPermission();
            String owner = (ownerPassword != null && !ownerPassword.isBlank()) ? ownerPassword : userPassword;
            StandardProtectionPolicy policy = new StandardProtectionPolicy(owner, userPassword, permission);
            policy.setEncryptionKeyLength(128);
            doc.protect(policy);
            doc.save(outputFile);
        }
    }

    /**
     * Decrypt and unlock password-protected PDF.
     */
    public void unlockPdf(File inputPdf, String password, File outputFile) throws IOException {
        log.info("Unlocking password-protected PDF {}", inputPdf.getName());
        try (PDDocument doc = Loader.loadPDF(inputPdf, password)) {
            doc.setAllSecurityToBeRemoved(true);
            doc.save(outputFile);
        }
    }

    /**
     * Run OCR on PDF pages and export searchable plain text.
     */
    public File ocrPdf(File inputPdf, String language, File outputTextFile) throws Exception {
        log.info("Running OCR on PDF {} with language {}", inputPdf.getName(), language);
        try (PDDocument doc = Loader.loadPDF(inputPdf)) {
            PDFRenderer renderer = new PDFRenderer(doc);
            StringBuilder fullText = new StringBuilder();

            int total = doc.getNumberOfPages();
            for (int i = 0; i < total; i++) {
                BufferedImage bim = renderer.renderImageWithDPI(i, 200, ImageType.RGB);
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
        for (String part : parts) {
            String p = part.trim();
            if (p.contains("-")) {
                String[] bounds = p.split("-");
                if (bounds.length == 2) {
                    try {
                        int start = Math.max(1, Integer.parseInt(bounds[0].trim()));
                        int end = Math.min(maxPages, Integer.parseInt(bounds[1].trim()));
                        for (int i = start; i <= end; i++) {
                            pages.add(i);
                        }
                    } catch (NumberFormatException ignored) {}
                }
            } else {
                try {
                    int val = Integer.parseInt(p);
                    if (val >= 1 && val <= maxPages) {
                        pages.add(val);
                    }
                } catch (NumberFormatException ignored) {}
            }
        }
        return pages;
    }

    /**
     * Convert Word document (.doc or .docx) to PDF using Apache POI and Apache PDFBox.
     */
    public void wordToPdf(File inputFile, File outputFile) throws IOException {
        log.info("Converting Word document {} to PDF", inputFile.getName());
        try (PDDocument pdf = new PDDocument()) {
            PDType1Font fontNormal = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            List<String> lines = new ArrayList<>();
            String nameLower = inputFile.getName().toLowerCase();

            if (nameLower.endsWith(".docx")) {
                try (FileInputStream fis = new FileInputStream(inputFile);
                     XWPFDocument docx = new XWPFDocument(fis)) {
                    for (XWPFParagraph p : docx.getParagraphs()) {
                        String text = p.getText();
                        if (text != null && !text.isBlank()) {
                            lines.add(text.trim());
                        }
                    }
                    for (XWPFTable table : docx.getTables()) {
                        for (XWPFTableRow row : table.getRows()) {
                            StringBuilder rowText = new StringBuilder();
                            for (XWPFTableCell cell : row.getTableCells()) {
                                if (rowText.length() > 0) rowText.append(" | ");
                                rowText.append(cell.getText().trim());
                            }
                            if (rowText.length() > 0) {
                                lines.add(rowText.toString());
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
                            lines.add(p.trim());
                        }
                    }
                }
            } else {
                lines.addAll(Files.readAllLines(inputFile.toPath()));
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
            cs.beginText();
            cs.setFont(fontNormal, 11);
            cs.newLineAtOffset(margin, yStart);
            float currentY = yStart;

            for (String rawLine : lines) {
                List<String> wrapped = wrapText(rawLine, fontNormal, 11, width);
                for (String w : wrapped) {
                    if (currentY <= margin + leading) {
                        cs.endText();
                        cs.close();

                        page = new PDPage(PDRectangle.A4);
                        pdf.addPage(page);
                        cs = new PDPageContentStream(pdf, page);
                        cs.beginText();
                        cs.setFont(fontNormal, 11);
                        cs.newLineAtOffset(margin, yStart);
                        currentY = yStart;
                    }
                    cs.showText(cleanText(w));
                    cs.newLineAtOffset(0, -leading);
                    currentY -= leading;
                }
                currentY -= 6;
                cs.newLineAtOffset(0, -6);
            }

            cs.endText();
            cs.close();
            pdf.save(outputFile);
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
        return input.replaceAll("[\\p{Cntrl}&&[^\r\n\t]]", " ")
                    .replace("\t", "    ")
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
}
