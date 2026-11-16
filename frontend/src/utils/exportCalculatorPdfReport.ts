export interface PdfReportMetric {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface PdfReportTableSection {
  heading: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export interface CalculatorPdfReportOptions {
  title: string;
  subtitle?: string;
  category?: string;
  metrics: PdfReportMetric[];
  tables?: PdfReportTableSection[];
  notes?: string[];
}

/**
 * Generates and opens a clean, Kuwy-branded Financial & Auto-Finance PDF Report
 * ready for one-click "Save as PDF" or print.
 */
export function exportCalculatorPdfReport(options: CalculatorPdfReportOptions): void {
  const nowStr = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const escapeHtml = (val: string | number): string =>
    String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const metricsHtml = options.metrics
    .map(
      (m) => `
      <div class="metric-card ${m.highlight ? 'highlight' : ''}">
        <div class="metric-label">${escapeHtml(m.label)}</div>
        <div class="metric-value">${escapeHtml(m.value)}</div>
      </div>`
    )
    .join('');

  const tablesHtml = (options.tables || [])
    .map(
      (tbl) => `
      <div class="section">
        <h3>${escapeHtml(tbl.heading)}</h3>
        <table>
          <thead>
            <tr>
              ${tbl.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${tbl.rows
              .map(
                (r) => `
              <tr>
                ${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`
    )
    .join('');

  const notesHtml =
    options.notes && options.notes.length > 0
      ? `<div class="notes">
          <strong>Key Assumptions & Advisory Notes:</strong>
          <ul>
            ${options.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}
          </ul>
        </div>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(options.title)} — Kuwy Tools Report</title>
  <style>
    * { box-sizing: border-box; font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif; }
    body { margin: 0; padding: 28px; color: #0f172a; background: #ffffff; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid #e5322d;
      padding-bottom: 14px;
      margin-bottom: 22px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-badge {
      background: #e5322d;
      color: #ffffff;
      font-weight: 800;
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 16px;
    }
    .brand-title {
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
    }
    .meta {
      text-align: right;
      font-size: 12px;
      color: #64748b;
    }
    .report-title {
      font-size: 22px;
      font-weight: 800;
      margin: 0 0 4px 0;
      color: #0f172a;
    }
    .report-subtitle {
      font-size: 13px;
      color: #475569;
      margin: 0 0 20px 0;
    }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 12px;
      margin-bottom: 24px;
    }
    .metric-card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 12px 14px;
      background: #f8fafc;
    }
    .metric-card.highlight {
      border-color: #e5322d;
      background: #fff1f2;
    }
    .metric-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .metric-value {
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
    }
    .metric-card.highlight .metric-value {
      color: #be123c;
    }
    .section { margin-bottom: 22px; }
    .section h3 {
      font-size: 14px;
      font-weight: 700;
      color: #1e293b;
      margin: 0 0 8px 0;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 7px 10px;
      text-align: left;
    }
    th {
      background: #f1f5f9;
      font-weight: 700;
      color: #334155;
    }
    tr:nth-child(even) td { background: #f8fafc; }
    .notes {
      margin-top: 18px;
      padding: 12px 16px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      font-size: 12px;
      color: #475569;
    }
    .notes ul { margin: 6px 0 0 0; padding-left: 18px; }
    .footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      font-size: 11px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { padding: 12px; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom: 16px; text-align: right;">
    <button onclick="window.print()" style="background:#e5322d;color:#fff;border:none;padding:8px 18px;border-radius:999px;font-weight:700;cursor:pointer;">
      Save as PDF / Print Report
    </button>
  </div>
  <div class="header">
    <div class="brand">
      <span class="brand-badge">KUWY</span>
      <div>
        <div class="brand-title">Kuwy Tools &mdash; Financial &amp; Auto-Finance Intelligence</div>
        <div style="font-size:12px;color:#64748b;">${escapeHtml(options.category || 'Official Financial Computation Sheet')}</div>
      </div>
    </div>
    <div class="meta">
      <div><strong>Generated:</strong> ${escapeHtml(nowStr)}</div>
      <div>Verified by Kuwy Tools Suite</div>
    </div>
  </div>

  <h1 class="report-title">${escapeHtml(options.title)}</h1>
  ${options.subtitle ? `<p class="report-subtitle">${escapeHtml(options.subtitle)}</p>` : ''}

  <div class="metrics-grid">
    ${metricsHtml}
  </div>

  ${tablesHtml}
  ${notesHtml}

  <div class="footer">
    <span>Kuwy Technology Service Pvt. Ltd. (@kuwy.in)</span>
    <span>Computer Generated Statement &bull; Ready for Loan &amp; Tax File Attachment</span>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const printWin = window.open('', '_blank', 'width=920,height=780');
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  }
}
