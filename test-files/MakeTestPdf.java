import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.font.*;
import java.io.File;

public class MakeTestPdf {
    public static void main(String[] args) throws Exception {
        PDDocument doc = new PDDocument();
        PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
        for (int i = 1; i <= 3; i++) {
            PDPage page = new PDPage();
            doc.addPage(page);
            PDPageContentStream cs = new PDPageContentStream(doc, page);
            cs.beginText();
            cs.setFont(font, 18);
            cs.newLineAtOffset(100, 700);
            cs.showText("Sample Document Page " + i);
            cs.endText();
            cs.close();
        }
        doc.save(new File("test-files/sample_3pages.pdf"));
        doc.close();
        System.out.println("Created test-files/sample_3pages.pdf");
    }
}
