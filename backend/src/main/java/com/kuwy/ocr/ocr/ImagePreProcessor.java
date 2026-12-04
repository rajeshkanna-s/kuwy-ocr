package com.kuwy.ocr.ocr;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.awt.image.ConvolveOp;
import java.awt.image.DataBufferByte;
import java.awt.image.Kernel;

@Component
public class ImagePreProcessor {

    private static final Logger log = LoggerFactory.getLogger(ImagePreProcessor.class);

    /**
     * Preprocesses an image for Tesseract 5 LSTM OCR:
     * 1. Normalizes dimensions (upscales small images up to 4x; caps oversized high-MP photos at 2000px).
     * 2. Adds a clean white border margin (24px) so text near edges is never clipped by page segmentation.
     * 3. Converts to 8-bit grayscale (preserving anti-aliased strokes needed by LSTM neural networks).
     * 4. Applies fast LUT histogram contrast normalization and mild unsharp-mask sharpening.
     */
    public BufferedImage preprocess(BufferedImage original) {
        if (original == null) {
            return null;
        }

        try {
            BufferedImage sized = normalizeDimensions(original, 1100, 2000);
            BufferedImage padded = addWhiteMargin(sized, 24);
            BufferedImage grayscale = toGrayscale(padded);
            BufferedImage normalized = normalizeContrast(grayscale);
            return sharpen(normalized);
        } catch (Exception e) {
            log.warn("Image pre-processing failed, falling back to original image: {}", e.getMessage());
            return original;
        }
    }

    /**
     * Also provides a clean normalized RGB image (without grayscale/sharpening) for multi-pass OCR fallback.
     */
    public BufferedImage upscaleOnly(BufferedImage original) {
        if (original == null) return null;
        BufferedImage sized = normalizeDimensions(original, 1100, 2000);
        return addWhiteMargin(sized, 24);
    }

    /**
     * Enhances small cropped ID sectors (name/DOB block and bottom ID number block) for crisp single-block OCR.
     */
    public BufferedImage prepareCropForOcr(BufferedImage crop) {
        if (crop == null) return null;
        try {
            BufferedImage sized = normalizeDimensions(crop, 450, 1400);
            BufferedImage padded = addWhiteMargin(sized, 16);
            BufferedImage gray = toGrayscale(padded);
            return normalizeContrast(gray);
        } catch (Exception e) {
            return crop;
        }
    }

    /**
     * High-recovery preprocessing pass invoked when initial OCR confidence is low or text is sparse:
     * 1. Estimates text line skew angle (-6 deg to +6 deg) using horizontal projection profile variance and deskews.
     * 2. Applies local block adaptive contrast enhancement to recover shadowed or unevenly lit camera scans.
     */
    public BufferedImage deskewAndAdaptiveEnhance(BufferedImage original) {
        if (original == null) return null;
        try {
            BufferedImage sized = normalizeDimensions(original, 1200, 2000);
            BufferedImage gray = toGrayscale(sized);
            double skewAngle = estimateSkewAngleDegrees(gray);
            BufferedImage deskewed = Math.abs(skewAngle) >= 0.4 ? rotateImage(gray, -skewAngle) : gray;
            BufferedImage adaptive = adaptiveLocalContrast(deskewed, 32);
            BufferedImage padded = addWhiteMargin(adaptive, 24);
            return sharpen(toGrayscale(padded));
        } catch (Exception e) {
            log.warn("Deskew & adaptive contrast pass failed, using standard preprocess: {}", e.getMessage());
            return preprocess(original);
        }
    }

    private byte[] extractGrayBytes(BufferedImage gray) {
        if (gray.getType() == BufferedImage.TYPE_BYTE_GRAY
                && gray.getRaster().getDataBuffer() instanceof DataBufferByte db) {
            byte[] data = db.getData();
            if (data.length == gray.getWidth() * gray.getHeight()) {
                return data;
            }
        }
        return null;
    }

    private double estimateSkewAngleDegrees(BufferedImage gray) {
        int w = gray.getWidth();
        int h = gray.getHeight();
        int stepX = Math.max(1, w / 300);
        int stepY = Math.max(1, h / 300);
        byte[] pixels = extractGrayBytes(gray);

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
                int rowOffset = y * w;
                for (int x = 0; x < w; x += stepX) {
                    int lum = pixels != null ? (pixels[rowOffset + x] & 0xFF) : gray.getRaster().getSample(x, y, 0);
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
        byte[] srcBytes = extractGrayBytes(gray);
        byte[] dstBytes = extractGrayBytes(out);

        for (int ty = 0; ty < h; ty += tileSize) {
            for (int tx = 0; tx < w; tx += tileSize) {
                int tw = Math.min(tileSize, w - tx);
                int th = Math.min(tileSize, h - ty);
                int sum = 0;
                int min = 255;
                int max = 0;
                int count = tw * th;

                for (int y = ty; y < ty + th; y++) {
                    int rowOffset = y * w;
                    for (int x = tx; x < tx + tw; x++) {
                        int lum = srcBytes != null ? (srcBytes[rowOffset + x] & 0xFF) : gray.getRaster().getSample(x, y, 0);
                        sum += lum;
                        if (lum < min) min = lum;
                        if (lum > max) max = lum;
                    }
                }

                int mean = sum / Math.max(1, count);
                int range = max - min;

                for (int y = ty; y < ty + th; y++) {
                    int rowOffset = y * w;
                    for (int x = tx; x < tx + tw; x++) {
                        int lum = srcBytes != null ? (srcBytes[rowOffset + x] & 0xFF) : gray.getRaster().getSample(x, y, 0);
                        int enhanced;
                        if (range > 28) {
                            enhanced = (lum < mean - 10)
                                    ? Math.max(0, (lum - min) * 200 / Math.max(1, mean - min))
                                    : Math.min(255, 215 + (lum - mean) * 40 / Math.max(1, max - mean));
                        } else {
                            enhanced = lum > 150 ? 250 : lum;
                        }
                        int clamped = Math.max(0, Math.min(255, enhanced));
                        if (dstBytes != null) {
                            dstBytes[rowOffset + x] = (byte) clamped;
                        } else {
                            out.getRaster().setSample(x, y, 0, clamped);
                        }
                    }
                }
            }
        }
        return out;
    }

    private BufferedImage normalizeDimensions(BufferedImage image, int targetMinDimension, int maxAllowedDimension) {
        int w = image.getWidth();
        int h = image.getHeight();
        int min = Math.min(w, h);
        int max = Math.max(w, h);

        double factor = 1.0;
        if (max > maxAllowedDimension) {
            factor = (double) maxAllowedDimension / max;
        } else if (min < targetMinDimension) {
            factor = Math.min(4.0, (double) targetMinDimension / min);
            if (max * factor > maxAllowedDimension) {
                factor = Math.max(1.0, (double) maxAllowedDimension / max);
            }
        }

        if (Math.abs(factor - 1.0) < 0.02) {
            return image;
        }

        int newW = Math.max(1, (int) Math.round(w * factor));
        int newH = Math.max(1, (int) Math.round(h * factor));

        BufferedImage resized = new BufferedImage(newW, newH, BufferedImage.TYPE_INT_RGB);
        Graphics2D g2d = resized.createGraphics();
        g2d.setRenderingHint(RenderingHints.KEY_INTERPOLATION,
                factor < 1.0 ? RenderingHints.VALUE_INTERPOLATION_BILINEAR : RenderingHints.VALUE_INTERPOLATION_BICUBIC);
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
        if (image.getType() == BufferedImage.TYPE_BYTE_GRAY) {
            return image;
        }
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
        byte[] srcBytes = extractGrayBytes(grayImage);

        if (srcBytes != null) {
            for (byte b : srcBytes) {
                histogram[b & 0xFF]++;
            }
        } else {
            for (int y = 0; y < height; y++) {
                for (int x = 0; x < width; x++) {
                    histogram[grayImage.getRaster().getSample(x, y, 0)]++;
                }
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
        byte[] dstBytes = extractGrayBytes(out);

        if (srcBytes != null && dstBytes != null) {
            byte[] lut = new byte[256];
            for (int i = 0; i < 256; i++) {
                int stretched = Math.round((i - minLum) * scale);
                if (stretched < 0) stretched = 0;
                if (stretched > 255) stretched = 255;
                lut[i] = (byte) stretched;
            }
            for (int i = 0; i < totalPixels; i++) {
                dstBytes[i] = lut[srcBytes[i] & 0xFF];
            }
        } else {
            for (int y = 0; y < height; y++) {
                for (int x = 0; x < width; x++) {
                    int lum = grayImage.getRaster().getSample(x, y, 0);
                    int stretched = Math.round((lum - minLum) * scale);
                    if (stretched < 0) stretched = 0;
                    if (stretched > 255) stretched = 255;
                    out.getRaster().setSample(x, y, 0, stretched);
                }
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
