package com.kuwy.ocr.pdf.service;

import lombok.extern.slf4j.Slf4j;
import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.hwpf.usermodel.CharacterRun;
import org.apache.poi.hwpf.usermodel.Paragraph;
import org.apache.poi.hwpf.usermodel.Range;
import org.apache.poi.hwpf.usermodel.Table;
import org.apache.poi.hwpf.usermodel.TableCell;
import org.apache.poi.hwpf.usermodel.TableIterator;
import org.apache.poi.hwpf.usermodel.TableRow;
import org.apache.poi.xwpf.usermodel.*;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.*;
import org.springframework.web.util.HtmlUtils;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.*;

/**
 * Converts Word documents (.docx / .doc) into structured, styled HTML5 preserving exact
 * document element order (paragraphs, headings, shaded banners, section borders, bullet/numbered lists,
 * embedded images, tables with cell shading/borders/column widths, page breaks, and running headers/footers)
 * so Headless Chromium can render a faithful print PDF.
 */
@Slf4j
public class WordToHtmlConverter {

    private static final double TWIPS_PER_PT = 20.0;

    public String convertToHtml(File inputFile) throws IOException {
        String nameLower = inputFile.getName().toLowerCase(Locale.ROOT);
        if (nameLower.endsWith(".docx")) {
            return convertDocxToHtml(inputFile);
        }
        if (nameLower.endsWith(".doc")) {
            return convertDocToHtml(inputFile);
        }
        String raw = Files.readString(inputFile.toPath(), StandardCharsets.UTF_8);
        return wrapHtmlDocument("Word Document", "", "<pre style=\"white-space:pre-wrap;font-family:Segoe UI,Calibri,Arial,sans-serif;\">" + escape(raw) + "</pre>");
    }

    private String convertDocxToHtml(File inputFile) throws IOException {
        try (FileInputStream fis = new FileInputStream(inputFile);
             XWPFDocument docx = new XWPFDocument(fis)) {

            String pageCss = buildPageCss(docx);
            StringBuilder body = new StringBuilder();

            boolean inList = false;
            boolean currentListOrdered = false;

            for (IBodyElement element : docx.getBodyElements()) {
                if (element instanceof XWPFParagraph p) {
                    boolean hasPageBreak = hasPageBreak(p);
                    if (hasPageBreak && inList) {
                        body.append(currentListOrdered ? "</ol>\n" : "</ul>\n");
                        inList = false;
                    }
                    if (hasPageBreak) {
                        body.append("<div class=\"docx-page-break\"></div>\n");
                    }

                    boolean isList = p.getNumID() != null && !p.getText().isBlank();
                    boolean isOrdered = isList && isOrderedList(docx, p);

                    if (isList) {
                        if (!inList || currentListOrdered != isOrdered) {
                            if (inList) {
                                body.append(currentListOrdered ? "</ol>\n" : "</ul>\n");
                            }
                            body.append(isOrdered ? "<ol class=\"docx-list\">\n" : "<ul class=\"docx-list\">\n");
                            inList = true;
                            currentListOrdered = isOrdered;
                        }
                        body.append(renderParagraphHtml(docx, p, true));
                    } else {
                        if (inList) {
                            body.append(currentListOrdered ? "</ol>\n" : "</ul>\n");
                            inList = false;
                        }
                        String rendered = renderParagraphHtml(docx, p, false);
                        if (!rendered.isEmpty()) {
                            body.append(rendered);
                        }
                    }
                } else if (element instanceof XWPFTable table) {
                    if (inList) {
                        body.append(currentListOrdered ? "</ol>\n" : "</ul>\n");
                        inList = false;
                    }
                    body.append(renderTableHtml(docx, table));
                }
            }

            if (inList) {
                body.append(currentListOrdered ? "</ol>\n" : "</ul>\n");
            }

            if (body.isEmpty()) {
                body.append("<p>[Empty Word Document]</p>");
            }
            return wrapHtmlDocument(inputFile.getName(), pageCss, body.toString());
        }
    }

    private String convertDocToHtml(File inputFile) throws IOException {
        try (FileInputStream fis = new FileInputStream(inputFile);
             HWPFDocument doc = new HWPFDocument(fis)) {
            Range range = doc.getRange();
            StringBuilder body = new StringBuilder();
            TableIterator tableIterator = new TableIterator(range);

            int numParas = range.numParagraphs();
            int i = 0;
            while (i < numParas) {
                Paragraph p = range.getParagraph(i);
                if (p.isInTable()) {
                    try {
                        Table table = tableIterator.next();
                        body.append(renderHwpfTable(table));
                        while (i < numParas && range.getParagraph(i).isInTable()) {
                            i++;
                        }
                        continue;
                    } catch (Exception ignored) {
                        // Fall through to normal paragraph rendering if table iterator desyncs
                    }
                }

                StringBuilder runsHtml = new StringBuilder();
                for (int r = 0; r < p.numCharacterRuns(); r++) {
                    CharacterRun run = p.getCharacterRun(r);
                    String txt = cleanControlChars(run.text());
                    if (txt.isEmpty()) continue;
                    StringBuilder style = new StringBuilder();
                    if (run.isBold()) style.append("font-weight:700;");
                    if (run.isItalic()) style.append("font-style:italic;");
                    if (run.getFontSize() > 0) {
                        style.append(String.format(Locale.US, "font-size:%.1fpt;", run.getFontSize() / 2.0));
                    }
                    runsHtml.append("<span style=\"").append(style).append("\">")
                            .append(escapeWithLineBreaks(txt)).append("</span>");
                }
                if (!runsHtml.isEmpty()) {
                    String align = switch (p.getJustification()) {
                        case 1 -> "center";
                        case 2 -> "right";
                        case 3 -> "justify";
                        default -> "left";
                    };
                    body.append("<p style=\"margin:0 0 6pt 0;text-align:").append(align).append(";\">")
                            .append(runsHtml).append("</p>\n");
                }
                i++;
            }
            String defaultPage = "@page { size: letter; margin: 54pt; }";
            return wrapHtmlDocument(inputFile.getName(), defaultPage, body.toString());
        }
    }

    private String renderHwpfTable(Table table) {
        StringBuilder sb = new StringBuilder("<table class=\"docx-table\"><tbody>\n");
        for (int r = 0; r < table.numRows(); r++) {
            TableRow row = table.getRow(r);
            sb.append("<tr>");
            for (int c = 0; c < row.numCells(); c++) {
                TableCell cell = row.getCell(c);
                String text = cleanControlChars(cell.text()).trim();
                String tag = r == 0 ? "th" : "td";
                sb.append("<").append(tag).append(">").append(escapeWithLineBreaks(text)).append("</").append(tag).append(">");
            }
            sb.append("</tr>\n");
        }
        sb.append("</tbody></table>\n");
        return sb.toString();
    }

    private String buildPageCss(XWPFDocument docx) {
        StringBuilder css = new StringBuilder();
        double widthPt = 612.0;  // Default US Letter width
        double heightPt = 792.0; // Default US Letter height
        double topPt = 54.0, rightPt = 54.0, bottomPt = 54.0, leftPt = 54.0;

        CTSectPr sectPr = docx.getDocument().getBody() != null ? docx.getDocument().getBody().getSectPr() : null;
        if (sectPr != null) {
            CTPageSz pgSz = sectPr.getPgSz();
            if (pgSz != null) {
                Double w = toPts(pgSz.getW());
                Double h = toPts(pgSz.getH());
                if (w != null && w > 100) widthPt = w;
                if (h != null && h > 100) heightPt = h;
            }
            CTPageMar pgMar = sectPr.getPgMar();
            if (pgMar != null) {
                Double t = toPts(pgMar.getTop());
                Double r = toPts(pgMar.getRight());
                Double b = toPts(pgMar.getBottom());
                Double l = toPts(pgMar.getLeft());
                if (t != null && t >= 0) topPt = Math.max(t, 28.0);
                if (r != null && r >= 0) rightPt = Math.max(r, 24.0);
                if (b != null && b >= 0) bottomPt = Math.max(b, 28.0);
                if (l != null && l >= 0) leftPt = Math.max(l, 24.0);
            }
        }

        css.append(String.format(Locale.US,
                "@page {\n  size: %.2fpt %.2fpt;\n  margin: %.2fpt %.2fpt %.2fpt %.2fpt;\n",
                widthPt, heightPt, topPt, rightPt, bottomPt, leftPt));

        // Running Header from header1.xml
        for (XWPFHeader header : docx.getHeaderList()) {
            String hText = header.getText() != null ? header.getText().trim() : "";
            if (!hText.isEmpty()) {
                String alignBox = resolveHeaderFooterBox(header.getParagraphs(), true);
                css.append(String.format(Locale.US,
                        "  %s { content: \"%s\"; font-family: Calibri, \"Segoe UI\", Arial, sans-serif; font-size: 8.5pt; color: #808080; vertical-align: bottom; padding-bottom: 6pt; }\n",
                        alignBox, escapeCssContent(hText)));
                break;
            }
        }

        // Running Footer from footer1.xml (supports dynamic PAGE numbering)
        for (XWPFFooter footer : docx.getFooterList()) {
            String fText = extractFooterTextWithCounter(footer);
            if (!fText.isEmpty()) {
                String alignBox = resolveHeaderFooterBox(footer.getParagraphs(), false);
                css.append(String.format(Locale.US,
                        "  %s { content: %s; font-family: Calibri, \"Segoe UI\", Arial, sans-serif; font-size: 9pt; color: #555555; vertical-align: top; padding-top: 6pt; }\n",
                        alignBox, fText));
                break;
            }
        }

        css.append("}\n");
        return css.toString();
    }

    private String resolveHeaderFooterBox(List<XWPFParagraph> paras, boolean isHeader) {
        ParagraphAlignment align = ParagraphAlignment.RIGHT;
        for (XWPFParagraph p : paras) {
            if (p.getAlignment() != null && p.getAlignment() != ParagraphAlignment.LEFT) {
                align = p.getAlignment();
                break;
            }
            if (p.getCTP() != null && p.getCTP().getPPr() != null && p.getCTP().getPPr().getJc() != null) {
                STJc.Enum jc = p.getCTP().getPPr().getJc().getVal();
                if (jc == STJc.CENTER) align = ParagraphAlignment.CENTER;
                else if (jc == STJc.RIGHT) align = ParagraphAlignment.RIGHT;
                else align = ParagraphAlignment.LEFT;
                break;
            }
        }
        String pos = switch (align) {
            case CENTER -> "center";
            case RIGHT -> "right";
            default -> "left";
        };
        return (isHeader ? "@top-" : "@bottom-") + pos;
    }

    private String extractFooterTextWithCounter(XWPFFooter footer) {
        StringBuilder literal = new StringBuilder();
        boolean hasPageCounter = false;
        boolean hasNumPagesCounter = false;
        for (XWPFParagraph p : footer.getParagraphs()) {
            String xml = p.getCTP() != null ? p.getCTP().xmlText() : "";
            if (xml.contains("PAGE")) hasPageCounter = true;
            if (xml.contains("NUMPAGES")) hasNumPagesCounter = true;
            for (XWPFRun r : p.getRuns()) {
                String t = r.text();
                if (t != null && !t.isEmpty()) {
                    literal.append(t);
                }
            }
        }
        String raw = literal.toString().replaceAll("\\s+", " ").trim();
        if (hasPageCounter) {
            String prefix = raw.replaceAll("\\d+$", "").trim();
            if (prefix.isEmpty() || prefix.equalsIgnoreCase("Page")) {
                prefix = "Page";
            }
            if (hasNumPagesCounter) {
                return "\"" + escapeCssContent(prefix) + " \" counter(page) \" of \" counter(pages)";
            }
            return "\"" + escapeCssContent(prefix) + " \" counter(page)";
        }
        return raw.isEmpty() ? "" : "\"" + escapeCssContent(raw) + "\"";
    }

    private boolean hasPageBreak(XWPFParagraph p) {
        if (p.isPageBreak()) return true;
        if (p.getCTP() != null && p.getCTP().getPPr() != null && p.getCTP().getPPr().getPageBreakBefore() != null) {
            return true;
        }
        for (XWPFRun r : p.getRuns()) {
            if (r.getCTR() != null) {
                for (CTBr br : r.getCTR().getBrList()) {
                    if (br.getType() == STBrType.PAGE) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private boolean isOrderedList(XWPFDocument docx, XWPFParagraph p) {
        try {
            BigInteger numId = p.getNumID();
            if (numId == null || docx.getNumbering() == null) return false;
            XWPFNum num = docx.getNumbering().getNum(numId);
            if (num == null || num.getCTNum() == null || num.getCTNum().getAbstractNumId() == null) return false;
            XWPFAbstractNum abs = docx.getNumbering().getAbstractNum(num.getCTNum().getAbstractNumId().getVal());
            if (abs == null || abs.getCTAbstractNum() == null) return false;
            int lvlIdx = p.getNumIlvl() != null ? p.getNumIlvl().intValue() : 0;
            for (CTLvl lvl : abs.getCTAbstractNum().getLvlList()) {
                if (lvl.getIlvl() != null && lvl.getIlvl().intValue() == lvlIdx && lvl.getNumFmt() != null) {
                    STNumberFormat.Enum fmt = lvl.getNumFmt().getVal();
                    return fmt != STNumberFormat.BULLET;
                }
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    private String renderParagraphHtml(XWPFDocument docx, XWPFParagraph p, boolean asListItem) {
        StringBuilder runsHtml = new StringBuilder();
        for (XWPFRun run : p.getRuns()) {
            runsHtml.append(renderRunHtml(docx, p, run));
        }

        if (runsHtml.isEmpty()) {
            // Preserve intentional visual spacer paragraphs if not a pure page break container
            if (hasPageBreak(p)) return "";
            return "<div style=\"height:6pt;\"></div>\n";
        }

        StringBuilder style = new StringBuilder();
        CTPPr ppr = p.getCTP() != null ? p.getCTP().getPPr() : null;
        XWPFStyle wordStyle = p.getStyle() != null && docx.getStyles() != null ? docx.getStyles().getStyle(p.getStyle()) : null;

        // Alignment
        if (p.getAlignment() != null && p.getAlignment() != ParagraphAlignment.LEFT) {
            String cssAlign = switch (p.getAlignment()) {
                case CENTER -> "center";
                case RIGHT -> "right";
                case BOTH, DISTRIBUTE -> "justify";
                default -> "left";
            };
            style.append("text-align:").append(cssAlign).append(";");
        }

        // Spacing before/after (clamp excessively large cover top margins slightly so cover stays on Page 1)
        int spBefore = p.getSpacingBefore();
        int spAfter = p.getSpacingAfter();
        if (spBefore > 0) {
            double pt = Math.min(spBefore / TWIPS_PER_PT, 72.0);
            style.append(String.format(Locale.US, "margin-top:%.1fpt;", pt));
        } else {
            style.append("margin-top:0;");
        }
        if (spAfter >= 0) {
            double pt = Math.min(spAfter / TWIPS_PER_PT, 36.0);
            style.append(String.format(Locale.US, "margin-bottom:%.1fpt;", pt));
        } else {
            style.append("margin-bottom:5pt;");
        }

        // Paragraph shading (e.g. #1F3864 Project banner headers)
        String fillHex = extractShadingFill(ppr);
        if (fillHex != null) {
            style.append("background-color:#").append(fillHex).append(";padding:5pt 9pt;border-radius:2pt;");
        }

        // Paragraph borders (e.g. bottom 2E75B6 line under section headers)
        if (ppr != null && ppr.getPBdr() != null) {
            CTPBdr bdr = ppr.getPBdr();
            appendBorderCss(style, "border-bottom", bdr.getBottom());
            appendBorderCss(style, "border-top", bdr.getTop());
            appendBorderCss(style, "border-left", bdr.getLeft());
            appendBorderCss(style, "border-right", bdr.getRight());
            if (bdr.getBottom() != null) {
                style.append("padding-bottom:2.5pt;");
            }
            if (bdr.getLeft() != null) {
                style.append("padding-left:8pt;");
            }
        }

        // Indentation for non-list paragraphs
        if (!asListItem && p.getIndentationLeft() > 0) {
            style.append(String.format(Locale.US, "padding-left:%.1fpt;", p.getIndentationLeft() / TWIPS_PER_PT));
        }

        // Apply base style defaults (e.g. Heading1 color #2E74B5 & size 16pt) when runs omit overrides
        String styleColor = extractStyleColor(wordStyle);
        Double styleFontPt = extractStyleFontPt(wordStyle);
        if (styleColor != null) {
            style.append("color:#").append(styleColor).append(";");
        }
        if (styleFontPt != null) {
            style.append(String.format(Locale.US, "font-size:%.1fpt;", styleFontPt));
        }

        boolean isHeading = (p.getStyle() != null && p.getStyle().toLowerCase(Locale.ROOT).contains("heading"))
                || fillHex != null
                || (ppr != null && ppr.getPBdr() != null && ppr.getPBdr().getBottom() != null)
                || (ppr != null && ppr.getKeepNext() != null);
        if (isHeading) {
            style.append("break-after:avoid;page-break-after:avoid;");
        }

        String tag = asListItem ? "li" : "p";
        return "<" + tag + " style=\"" + style + "\">" + runsHtml + "</" + tag + ">\n";
    }

    private String renderRunHtml(XWPFDocument docx, XWPFParagraph p, XWPFRun run) {
        StringBuilder out = new StringBuilder();

        // Embedded images inside the run
        List<XWPFPicture> pics = run.getEmbeddedPictures();
        if (pics != null && !pics.isEmpty()) {
            for (XWPFPicture pic : pics) {
                XWPFPictureData pd = pic.getPictureData();
                if (pd != null && pd.getData() != null) {
                    String mime = (pd.getPackagePart() != null && pd.getPackagePart().getContentType() != null)
                            ? pd.getPackagePart().getContentType()
                            : (pd.getPictureType() == Document.PICTURE_TYPE_PNG ? "image/png" : "image/jpeg");
                    String b64 = Base64.getEncoder().encodeToString(pd.getData());
                    out.append("<img src=\"data:").append(mime).append(";base64,").append(b64)
                       .append("\" style=\"max-width:100%;height:auto;display:inline-block;margin:4pt 0;\" />");
                }
            }
        }

        String text = run.text();
        CTR ctr = run.getCTR();
        boolean hasTab = ctr != null && !ctr.getTabList().isEmpty();
        boolean hasLineBr = ctr != null && ctr.getBrList().stream().anyMatch(b -> b.getType() != STBrType.PAGE);

        if ((text == null || text.isEmpty()) && !hasTab && !hasLineBr) {
            return out.toString();
        }

        StringBuilder style = new StringBuilder();
        if (run.isBold()) style.append("font-weight:700;");
        if (run.isItalic()) style.append("font-style:italic;");
        if (run.getUnderline() != null && run.getUnderline() != UnderlinePatterns.NONE) {
            style.append("text-decoration:underline;");
        }
        if (run.isStrikeThrough()) {
            style.append("text-decoration:line-through;");
        }

        Double szPt = run.getFontSizeAsDouble();
        if (szPt != null && szPt > 0) {
            style.append(String.format(Locale.US, "font-size:%.1fpt;", szPt));
        }

        String color = run.getColor();
        if (color != null && !color.isBlank() && !"auto".equalsIgnoreCase(color)) {
            style.append("color:#").append(color.trim()).append(";");
        }

        String fontFamily = run.getFontFamily();
        if (fontFamily != null && !fontFamily.isBlank()) {
            style.append("font-family:'").append(escapeAttr(fontFamily)).append("',Calibri,'Segoe UI',Arial,sans-serif;");
        }

        String renderedText = escapeWithLineBreaks(text != null ? text : "");
        if (hasTab) renderedText = renderedText + "&emsp;";
        if (hasLineBr) renderedText = renderedText + "<br/>";

        String span = "<span style=\"" + style + "\">" + renderedText + "</span>";
        if (run instanceof XWPFHyperlinkRun linkRun && docx != null) {
            XWPFHyperlink hl = linkRun.getHyperlink(docx);
            if (hl != null && hl.getURL() != null && !hl.getURL().isBlank()) {
                return out + "<a href=\"" + escapeAttr(hl.getURL()) + "\" style=\"color:#1d4ed8;text-decoration:underline;\">" + span + "</a>";
            }
        }
        return out + span;
    }

    private String renderTableHtml(XWPFDocument docx, XWPFTable table) {
        StringBuilder sb = new StringBuilder();
        sb.append("<table class=\"docx-table\">\n");

        // Column widths from tblGrid if defined
        if (table.getCTTbl() != null && table.getCTTbl().getTblGrid() != null) {
            List<CTTblGridCol> cols = table.getCTTbl().getTblGrid().getGridColList();
            double totalW = 0;
            for (CTTblGridCol col : cols) {
                Double w = toPts(col.getW());
                if (w != null && w > 0) totalW += w;
            }
            if (totalW > 0 && !cols.isEmpty()) {
                sb.append("<colgroup>");
                for (CTTblGridCol col : cols) {
                    Double w = toPts(col.getW());
                    double pct = (w != null && w > 0) ? (w * 100.0 / totalW) : (100.0 / cols.size());
                    sb.append(String.format(Locale.US, "<col style=\"width:%.2f%%;\"/>", pct));
                }
                sb.append("</colgroup>\n");
            }
        }

        List<XWPFTableRow> rows = table.getRows();
        List<XWPFTableRow> headerRows = new ArrayList<>();
        List<XWPFTableRow> bodyRows = new ArrayList<>();
        for (int rIdx = 0; rIdx < rows.size(); rIdx++) {
            XWPFTableRow row = rows.get(rIdx);
            boolean isHeader = row.isRepeatHeader()
                    || (rIdx == 0 && !row.getTableCells().isEmpty()
                    && extractShadingFill(row.getTableCells().get(0).getCTTc().getTcPr()) != null);
            if (isHeader && bodyRows.isEmpty()) {
                headerRows.add(row);
            } else {
                bodyRows.add(row);
            }
        }

        if (!headerRows.isEmpty()) {
            sb.append("<thead>\n");
            for (XWPFTableRow r : headerRows) sb.append(renderTableRow(docx, r, true));
            sb.append("</thead>\n");
        }
        if (!bodyRows.isEmpty()) {
            sb.append("<tbody>\n");
            for (XWPFTableRow r : bodyRows) sb.append(renderTableRow(docx, r, false));
            sb.append("</tbody>\n");
        }
        sb.append("</table>\n");
        return sb.toString();
    }

    private String renderTableRow(XWPFDocument docx, XWPFTableRow row, boolean isHeader) {
        StringBuilder sb = new StringBuilder("<tr style=\"break-inside:avoid;page-break-inside:avoid;\">");
        String tag = isHeader ? "th" : "td";
        for (XWPFTableCell cell : row.getTableCells()) {
            CTTcPr tcPr = cell.getCTTc() != null ? cell.getCTTc().getTcPr() : null;
            if (tcPr != null && tcPr.getVMerge() != null && tcPr.getVMerge().getVal() == null) {
                // Continuation of vertically merged cell
                continue;
            }
            StringBuilder cellStyle = new StringBuilder("vertical-align:top;");
            String fill = cell.getColor();
            if (fill == null || fill.isBlank() || "auto".equalsIgnoreCase(fill)) {
                fill = extractShadingFill(tcPr);
            }
            if (fill != null) {
                cellStyle.append("background-color:#").append(fill).append(";");
            }
            String colspanAttr = "";
            if (tcPr != null && tcPr.getGridSpan() != null && tcPr.getGridSpan().getVal() != null) {
                int span = tcPr.getGridSpan().getVal().intValue();
                if (span > 1) colspanAttr = " colspan=\"" + span + "\"";
            }

            sb.append("<").append(tag).append(colspanAttr).append(" style=\"").append(cellStyle).append("\">");
            StringBuilder cellBody = new StringBuilder();
            for (XWPFParagraph p : cell.getParagraphs()) {
                String rendered = renderParagraphHtml(docx, p, false);
                cellBody.append(rendered);
            }
            sb.append(cellBody.isEmpty() ? "&nbsp;" : cellBody);
            sb.append("</").append(tag).append(">");
        }
        sb.append("</tr>\n");
        return sb.toString();
    }

    private void appendBorderCss(StringBuilder style, String cssProp, CTBorder bdr) {
        if (bdr == null) return;
        STBorder.Enum val = bdr.getVal();
        if (val == STBorder.NONE || val == STBorder.NIL) return;
        double pt = bdr.getSz() != null ? Math.max(0.5, bdr.getSz().doubleValue() / 8.0) : 0.75;
        String col = (bdr.xgetColor() != null && bdr.xgetColor().getStringValue() != null
                && !"auto".equalsIgnoreCase(bdr.xgetColor().getStringValue()))
                ? "#" + bdr.xgetColor().getStringValue()
                : "#94a3b8";
        style.append(String.format(Locale.US, "%s:%.2fpt solid %s;", cssProp, pt, col));
    }

    private String extractShadingFill(CTPPr ppr) {
        return ppr != null ? extractShd(ppr.getShd()) : null;
    }

    private String extractShadingFill(CTTcPr tcPr) {
        return tcPr != null ? extractShd(tcPr.getShd()) : null;
    }

    private String extractShd(CTShd shd) {
        if (shd == null || shd.xgetFill() == null) return null;
        String val = shd.xgetFill().getStringValue();
        if (val == null || val.isBlank() || "auto".equalsIgnoreCase(val)) return null;
        return val.trim();
    }

    private String extractStyleColor(XWPFStyle style) {
        if (style == null || style.getCTStyle() == null || style.getCTStyle().getRPr() == null) return null;
        var colors = style.getCTStyle().getRPr().getColorList();
        if (colors != null && !colors.isEmpty() && colors.get(0).xgetVal() != null) {
            String v = colors.get(0).xgetVal().getStringValue();
            if (v != null && !"auto".equalsIgnoreCase(v)) return v.trim();
        }
        return null;
    }

    private Double extractStyleFontPt(XWPFStyle style) {
        if (style == null || style.getCTStyle() == null || style.getCTStyle().getRPr() == null) return null;
        var sizes = style.getCTStyle().getRPr().getSzList();
        if (sizes != null && !sizes.isEmpty() && sizes.get(0).getVal() != null) {
            return ((Number) sizes.get(0).getVal()).doubleValue() / 2.0;
        }
        return null;
    }

    private Double toPts(Object twipsObj) {
        if (twipsObj instanceof BigInteger bi) {
            return bi.doubleValue() / TWIPS_PER_PT;
        }
        if (twipsObj instanceof Number n) {
            return n.doubleValue() / TWIPS_PER_PT;
        }
        return null;
    }

    private String wrapHtmlDocument(String title, String pageCss, String bodyHtml) {
        return "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"UTF-8\">\n<title>"
                + escape(title) + "</title>\n<style>\n"
                + pageCss
                + "* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }\n"
                + "html, body { margin: 0; padding: 0; background: #ffffff; color: #111827; font-family: Calibri, \"Segoe UI\", Arial, sans-serif; font-size: 10.5pt; line-height: 1.42; }\n"
                + "p { margin: 0 0 5pt 0; }\n"
                + ".docx-page-break { page-break-before: always; break-before: page; height: 0; margin: 0; padding: 0; }\n"
                + ".docx-list { margin: 2pt 0 7pt 0; padding-left: 18pt; }\n"
                + ".docx-list li { margin: 0 0 3.5pt 0; }\n"
                + ".docx-table { width: 100%; border-collapse: collapse; margin: 6pt 0 10pt 0; font-size: 9.5pt; }\n"
                + ".docx-table th, .docx-table td { border: 0.75pt solid #b6c2d2; padding: 5pt 7pt; text-align: left; word-wrap: break-word; }\n"
                + ".docx-table th p, .docx-table td p { margin: 0 0 2pt 0; }\n"
                + ".docx-table th p:last-child, .docx-table td p:last-child { margin-bottom: 0; }\n"
                + "</style>\n</head>\n<body>\n"
                + bodyHtml
                + "\n</body>\n</html>";
    }

    private String cleanControlChars(String s) {
        if (s == null) return "";
        return s.replace("\u0007", "").replace("\r", "\n");
    }

    private String escape(String text) {
        return HtmlUtils.htmlEscape(text == null ? "" : text);
    }

    private String escapeWithLineBreaks(String text) {
        return escape(text).replace("\n", "<br/>");
    }

    private String escapeAttr(String s) {
        return escape(s).replace("'", "&#39;");
    }

    private String escapeCssContent(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", " ");
    }
}
