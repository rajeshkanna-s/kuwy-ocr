import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

public class CreateTestImage {
    public static void main(String[] args) throws Exception {
        int width = 800;
        int height = 500;
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, width, height);

        g.setColor(Color.BLACK);
        g.setFont(new Font("Arial", Font.BOLD, 28));
        g.drawString("KUWY MOTOR CREDIT LOAN RECEIPT", 50, 60);

        g.setFont(new Font("Arial", Font.PLAIN, 20));
        g.drawString("Receipt Number: RCT-2026-9901", 50, 110);
        g.drawString("Date: 11-Nov-2026", 50, 150);
        g.drawString("Borrower: Alexander Wright", 50, 190);
        g.drawString("Vehicle Loan EMI Installment: .00", 50, 230);
        g.drawString("Processing Fee: .00", 50, 270);
        g.drawString("Invoice Total: .00", 50, 310);
        g.drawString("Status: APPROVED AND VERIFIED", 50, 360);

        g.dispose();
        ImageIO.write(image, "png", new File("d:/SOFTWARE/ANTIGRAVITY/Kuwy-OCR/test-files/receipt.png"));
        System.out.println("Receipt image created successfully.");
    }
}
