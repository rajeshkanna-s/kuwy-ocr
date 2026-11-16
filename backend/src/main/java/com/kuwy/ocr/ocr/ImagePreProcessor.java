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

    /**
     * High-recovery preprocessing pass invoked when initial OCR confidence falls below 70%:
     * 1. Estimates text line skew angle (-6 deg to +6 deg) using horizontal projection profile variance and deskews.
     * 2. Applies local block adaptive contrast enhancement to recover shadowed or unevenly lit camera scans.
     */
    public BufferedImage deskewAndAdaptiveEnhance(BufferedImage original) {
        if (original == null) return null;
        try {
            BufferedImage scaled = upscaleIfSmall(original, 1500);
            BufferedImage gray = toGrayscale(scaled);
            double skewAngle = estimateSkewAngleDegrees(gray);
            BufferedImage deskewed = Math.abs(skewAngle) >= 0.4 ? rotateImage(gray, -skewAngle) : gray;
            BufferedImage adaptive = adaptiveLocalContrast(deskewed, 32);
            BufferedImage padded = addWhiteMargin(adaptive, 28);
            return sharpen(toGrayscale(padded));
        } catch (Exception e) {
            log.warn("Deskew & adaptive contrast pass failed, using standard preprocess: {}", e.getMessage());
            return preprocess(original);
        }
    }

    private double estimateSkewAngleDegrees(BufferedImage gray) {
        int w = gray.getWidth();
        int h = gray.getHeight();
        int stepX = Math.max(1, w / 350);
        int stepY = Math.max(1, h / 350);

        double bestAngle = 0.0;
        double maxVariance = -1.0;

        for (double angle = -6.0; angle <= 6.0; angle += 0.75) {
            double rad = Math.toRadians(angle);
            double sin = Math.sin(rad);
            double cos = Math.cos(rad);
            int cx = w / 2;
            int cy = h / 2;

            int[] rowProfile = new int[h];
            for (int y = 0; y < h; y += stepY) {
                for (int x = 0; x < w; x += stepX) {
                    int lum = gray.getRaster().getSample(x, y, 0);
                    if (lum < 165) {
                        int projY = (int) Math.round(-(x - cx) * sin + (y - cy) * cos + cy);
                        if (projY >= 0 && projY < h) {
                            rowProfile[projY] += (255 - lum);
                        }
                    }
                }
            }

            double sum = 0;
            double sumSq = 0;
            int count = 0;
            for (int v : rowProfile) {
                if (v > 0) {
                    sum += v;
                    sumSq += (double) v * v;
                    count++;
                }
            }
            if (count > 5) {
                double mean = sum / count;
                double variance = (sumSq / count) - (mean * mean);
                if (variance > maxVariance) {
                    maxVariance = variance;
                    bestAngle = angle;
                }
            }
        }
        return bestAngle;
    }

    private BufferedImage rotateImage(BufferedImage src, double degrees) {
        int w = src.getWidth();
        int h = src.getHeight();
        BufferedImage rotated = new BufferedImage(w, h, BufferedImage.TYPE_BYTE_GRAY);
        Graphics2D g2d = rotated.createGraphics();
        g2d.setColor(Color.WHITE);
        g2d.fillRect(0, 0, w, h);
        g2d.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g2d.rotate(Math.toRadians(degrees), w / 2.0, h / 2.0);
        g2d.drawImage(src, 0, 0, null);
        g2d.dispose();
        return rotated;
    }

    private BufferedImage adaptiveLocalContrast(BufferedImage gray, int tileSize) {
        int w = gray.getWidth();
        int h = gray.getHeight();
        BufferedImage out = new BufferedImage(w, h, BufferedImage.TYPE_BYTE_GRAY);

        for (int ty = 0; ty < h; ty += tileSize) {
            for (int tx = 0; tx < w; tx += tileSize) {
                int tw = Math.min(tileSize, w - tx);
                int th = Math.min(tileSize, h - ty);
                int sum = 0;
                int min = 255;
                int max = 0;
                int count = tw * th;

                for (int y = ty; y < ty + th; y++) {
                    for (int x = tx; x < tx + tw; x++) {
                        int lum = gray.getRaster().getSample(x, y, 0);
                        sum += lum;
                        if (lum < min) min = lum;
                        if (lum > max) max = lum;
                    }
                }

                int mean = sum / Math.max(1, count);
                int range = max - min;

                for (int y = ty; y < ty + th; y++) {
                    for (int x = tx; x < tx + tw; x++) {
                        int lum = gray.getRaster().getSample(x, y, 0);
                        int enhanced;
                        if (range > 28) {
                            enhanced = (lum < mean - 10)
                                    ? Math.max(0, (lum - min) * 200 / Math.max(1, mean - min))
                                    : Math.min(255, 215 + (lum - mean) * 40 / Math.max(1, max - mean));
                        } else {
                            enhanced = lum > 150 ? 250 : lum;
                        }
                        out.getRaster().setSample(x, y, 0, Math.max(0, Math.min(255, enhanced)));
                    }
                }
            }
        }
        return out;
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
