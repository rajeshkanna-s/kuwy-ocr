package com.kuwy.ocr.ocr;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.awt.image.RescaleOp;

@Component
public class ImagePreProcessor {

    private static final Logger log = LoggerFactory.getLogger(ImagePreProcessor.class);

    /**
     * Preprocesses an image to maximize Tesseract OCR recognition accuracy:
     * 1. Rescales low-resolution images
     * 2. Converts to Grayscale
     * 3. Enhances Contrast
     * 4. Applies Adaptive/Otsu Thresholding
     */
    public BufferedImage preprocess(BufferedImage original) {
        if (original == null) {
            return null;
        }

        try {
            // Step 1: Upscale small images if width or height < 1200
            BufferedImage scaled = upscaleIfSmall(original, 1500);

            // Step 2: Convert to Grayscale
            BufferedImage grayscale = toGrayscale(scaled);

            // Step 3: Contrast Enhancement
            BufferedImage contrast = enhanceContrast(grayscale);

            // Step 4: Otsu Binarization
            return applyOtsuThreshold(contrast);
        } catch (Exception e) {
            log.warn("Image pre-processing failed, falling back to original image: {}", e.getMessage());
            return original;
        }
    }

    private BufferedImage upscaleIfSmall(BufferedImage image, int targetMinDimension) {
        int w = image.getWidth();
        int h = image.getHeight();
        int min = Math.min(w, h);

        if (min >= targetMinDimension) {
            return image;
        }

        double factor = (double) targetMinDimension / min;
        if (factor > 3.0) {
            factor = 3.0; // limit scale factor to avoid excessive memory usage
        }

        int newW = (int) (w * factor);
        int newH = (int) (h * factor);

        BufferedImage resized = new BufferedImage(newW, newH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g2d = resized.createGraphics();
        g2d.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g2d.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g2d.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g2d.drawImage(image, 0, 0, newW, newH, null);
        g2d.dispose();
        return resized;
    }

    private BufferedImage toGrayscale(BufferedImage image) {
        BufferedImage gray = new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_BYTE_GRAY);
        Graphics2D g2d = gray.createGraphics();
        g2d.drawImage(image, 0, 0, null);
        g2d.dispose();
        return gray;
    }

    private BufferedImage enhanceContrast(BufferedImage grayImage) {
        // Rescale contrast using a contrast factor
        RescaleOp rescaleOp = new RescaleOp(1.25f, -15.0f, null);
        BufferedImage dest = new BufferedImage(grayImage.getWidth(), grayImage.getHeight(), BufferedImage.TYPE_BYTE_GRAY);
        rescaleOp.filter(grayImage, dest);
        return dest;
    }

    private BufferedImage applyOtsuThreshold(BufferedImage grayImage) {
        int width = grayImage.getWidth();
        int height = grayImage.getHeight();
        int[] histogram = new int[256];

        // Compute histogram
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int rgb = grayImage.getRGB(x, y) & 0xFF;
                histogram[rgb]++;
            }
        }

        // Otsu's thresholding
        int total = width * height;
        float sum = 0;
        for (int i = 0; i < 256; i++) {
            sum += i * histogram[i];
        }

        float sumB = 0;
        int wB = 0;
        float varMax = 0;
        int threshold = 128;

        for (int i = 0; i < 256; i++) {
            wB += histogram[i];
            if (wB == 0) continue;
            int wF = total - wB;
            if (wF == 0) break;

            sumB += (float) (i * histogram[i]);
            float mB = sumB / wB;
            float mF = (sum - sumB) / wF;

            float varBetween = (float) wB * (float) wF * (mB - mF) * (mB - mF);
            if (varBetween > varMax) {
                varMax = varBetween;
                threshold = i;
            }
        }

        // Apply threshold
        BufferedImage binary = new BufferedImage(width, height, BufferedImage.TYPE_BYTE_BINARY);
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int pixel = grayImage.getRGB(x, y) & 0xFF;
                if (pixel > threshold) {
                    binary.setRGB(x, y, Color.WHITE.getRGB());
                } else {
                    binary.setRGB(x, y, Color.BLACK.getRGB());
                }
            }
        }
        return binary;
    }
}

