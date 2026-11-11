package com.kuwy.ocr;

import com.kuwy.ocr.ocr.ImagePreProcessor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

public class ImagePreProcessorTest {

    private ImagePreProcessor preProcessor;

    @BeforeEach
    void setUp() {
        preProcessor = new ImagePreProcessor();
    }

    @Test
    void testPreprocessImageEnhancement(@TempDir Path tempDir) throws IOException {
        // Create a small test image with colored background and text
        int w = 200;
        int h = 100;
        BufferedImage testImage = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = testImage.createGraphics();
        g.setColor(new Color(230, 230, 240));
        g.fillRect(0, 0, w, h);
        g.setColor(Color.BLACK);
        g.drawString("AADHAAR 1234 5678 9012", 20, 50);
        g.dispose();

        Path imgPath = tempDir.resolve("sample.png");
        ImageIO.write(testImage, "png", imgPath.toFile());

        BufferedImage processed = preProcessor.preprocess(testImage);
        assertNotNull(processed);
        // Preprocessed image should be upscaled and padded with white margins
        assertTrue(processed.getWidth() > w);
        assertTrue(processed.getHeight() > h);
    }
}
