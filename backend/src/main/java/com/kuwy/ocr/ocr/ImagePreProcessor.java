package com.kuwy.ocr.ocr;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.awt.image.ConvolveOp;
import java.awt.image.Kernel;

@Component
public class ImagePreProcessor {

    private static final Logger log = LoggerFactory.getLogger(ImagePreProcessor.class);

    /**
     * Preprocesses an image for Tesseract 5 LSTM OCR:
     * 1. Upscale low-resolution images (up to 4x with bicubic interpolation) so small web screenshots are crisp.
     * 2. Add a clean white border margin (24px) so text near edges is never clipped by page segmentation.
     * 3. Convert to 8-bit grayscale (preserving anti-aliased strokes needed by LSTM neural networks;
     *    avoids destructive 1-bit global Otsu thresholding on shadowed/camera ID card photos).
     * 4. Apply dynamic histogram contrast normalization and mild unsharp-mask sharpening.
     */
    public BufferedImage preprocess(BufferedImage original) {
        if (original == null) {
            return null;
        }

        try {
            // Step 1: Upscale small images (target min dimension 1400px, up to 4x scale)
            BufferedImage scaled = upscaleIfSmall(original, 1400);

            // Step 2: Add white margin padding around image
            BufferedImage padded = addWhiteMargin(scaled, 24);

            // Step 3: Convert to 8-bit Grayscale
            BufferedImage grayscale = toGrayscale(padded);

            // Step 4: Normalize histogram contrast smoothly
            BufferedImage normalized = normalizeContrast(grayscale);

            // Step 5: Mild sharpening kernel to make text strokes crisp
            return sharpen(normalized);
        } catch (Exception e) {
            log.warn("Image pre-processing failed, falling back to original image: {}", e.getMessage());
            return original;
        }
    }

    /**
     * Also provides a clean upscaled RGB image (without grayscale/sharpening) for multi-pass OCR fallback.
     */
    public BufferedImage upscaleOnly(BufferedImage original) {
        if (original == null) return null;
        BufferedImage scaled = upscaleIfSmall(original, 1400);
        return addWhiteMargin(scaled, 24);
    }

    private BufferedImage upscaleIfSmall(BufferedImage image, int targetMinDimension) {
        int w = image.getWidth();
        int h = image.getHeight();
        int min = Math.min(w, h);

        if (min >= targetMinDimension) {
            return image;
        }

        double factor = (double) targetMinDimension / min;
        if (factor > 4.0) {
            factor = 4.0;
        }

        int newW = (int) Math.round(w * factor);
        int newH = (int) Math.round(h * factor);

        BufferedImage resized = new BufferedImage(newW, newH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g2d = resized.createGraphics();
        g2d.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g2d.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g2d.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g2d.drawImage(image, 0, 0, newW, newH, null);
        g2d.dispose();
        return resized;
    }

    private BufferedImage addWhiteMargin(BufferedImage image, int margin) {
        int newW = image.getWidth() + (margin * 2);
        int newH = image.getHeight() + (margin * 2);
        BufferedImage padded = new BufferedImage(newW, newH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g2d = padded.createGraphics();
        g2d.setColor(Color.WHITE);
        g2d.fillRect(0, 0, newW, newH);
        g2d.drawImage(image, margin, margin, null);
        g2d.dispose();
        return padded;
    }

    private BufferedImage toGrayscale(BufferedImage image) {
        BufferedImage gray = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_BYTE_GRAY);
        Graphics2D g2d = gray.createGraphics();
        g2d.drawImage(image, 0, 0, null);
        g2d.dispose();
        return gray;
    }

    private BufferedImage normalizeContrast(BufferedImage grayImage) {
        int width = grayImage.getWidth();
        int height = grayImage.getHeight();
        int[] histogram = new int[256];
        int totalPixels = width * height;

        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int lum = grayImage.getRaster().getSample(x, y, 0);
                histogram[lum]++;
            }
        }

        // Find 2nd and 98th percentile intensity to stretch contrast without clipping strokes
        int lowCut = (int) (totalPixels * 0.02);
        int highCut = (int) (totalPixels * 0.98);

        int minLum = 0;
        int count = 0;
        for (int i = 0; i < 256; i++) {
            count += histogram[i];
            if (count >= lowCut) {
                minLum = i;
                break;
            }
        }

        int maxLum = 255;
        count = 0;
        for (int i = 255; i >= 0; i--) {
            count += histogram[i];
            if (count >= (totalPixels - highCut)) {
                maxLum = i;
                break;
            }
        }

        if (maxLum - minLum < 20) {
            return grayImage;
        }

        BufferedImage out = new BufferedImage(width, height, BufferedImage.TYPE_BYTE_GRAY);
        float scale = 255.0f / (maxLum - minLum);

        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int lum = grayImage.getRaster().getSample(x, y, 0);
                int stretched = Math.round((lum - minLum) * scale);
                if (stretched < 0) stretched = 0;
                if (stretched > 255) stretched = 255;
                out.getRaster().setSample(x, y, 0, stretched);
            }
        }
        return out;
    }

    private BufferedImage sharpen(BufferedImage image) {
        float[] matrix = {
                 0.0f, -0.5f,  0.0f,
                -0.5f,  3.0f, -0.5f,
                 0.0f, -0.5f,  0.0f
        };
        Kernel kernel = new Kernel(3, 3, matrix);
        ConvolveOp op = new ConvolveOp(kernel, ConvolveOp.EDGE_NO_OP, null);
        BufferedImage dest = new BufferedImage(image.getWidth(), image.getHeight(), image.getType());
        op.filter(image, dest);
        return dest;
    }
}
