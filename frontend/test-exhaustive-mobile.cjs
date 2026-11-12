const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = 'C:\\Users\\RAJESHKANNAS\\.gemini\\antigravity\\brain\\e43a1c57-7ed2-4ca7-a289-2d7ddf509f84\\scratch\\screenshots';
const BASE_URL = 'http://localhost:5177';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// 1. Core Top-Level Routes
const CORE_ROUTES = [
  { name: 'Login Page', path: '/login', public: true },
  { name: 'Sign Up Page', path: '/signup', public: true },
  { name: 'Home / Ingestion', path: '/', public: false },
  { name: 'PDF Tools Hub', path: '/pdf-tools', public: false },
  { name: 'Document Repository', path: '/documents', public: false },
  { name: 'Document Detail / Result', path: '/documents/1', public: false },
  { name: 'Audit Log & Telemetry', path: '/audit', public: false },
  { name: 'API Documentation Hub', path: '/api-docs', public: true },
  { name: 'Kuwy Tools Home', path: '/tools', public: false },
];

// 2. Section Dashboards
const SECTION_DASHBOARDS = [
  { name: 'Section: Convertors', path: '/tools/convertors' },
  { name: 'Section: Business & Tax', path: '/tools/business-tax' },
  { name: 'Section: Loans & EMI', path: '/tools/loans-emi' },
  { name: 'Section: Investments', path: '/tools/investments' },
  { name: 'Section: Utilities', path: '/tools/utilities' },
  { name: 'Section: Dev Toolkit', path: '/tools/dev-toolkit' },
];

// 3. All 20 PDF Tool Workspaces
const PDF_WORKSPACES = [
  'merge', 'split', 'rotate', 'delete-pages', 'extract-pages', 'organize-pdf',
  'compress', 'compress-image', 'ocr', 'image-to-text', 'word-to-pdf',
  'images-to-pdf', 'pdf-to-images', 'html-to-pdf', 'edit-pdf', 'crop-pdf',
  'watermark', 'page-numbers', 'protect', 'unlock'
].map(id => ({ name: `PDF Tool: ${id}`, path: `/pdf-tools/${id}` }));

// 4. All Calculators & Dev Toolkit Tools (79 tools)
const TOOL_ROUTES = [
  // Business & Tax
  { name: 'Profit & Loss', path: '/tools/business-tax/profit-loss-calculator' },
  { name: 'ROI Calculator', path: '/tools/business-tax/roi-calculator' },
  { name: 'Break-Even', path: '/tools/business-tax/break-even-calculator' },
  { name: 'Income Tax Estimator', path: '/tools/business-tax/income-tax-estimator' },
  { name: 'Old Regime Tax', path: '/tools/business-tax/old-regime-tax' },
  { name: 'New Regime Tax', path: '/tools/business-tax/new-regime-tax' },
  { name: 'Tax Compare', path: '/tools/business-tax/tax-compare' },
  { name: 'GST / VAT', path: '/tools/business-tax/gst-vat-calculator' },
  { name: 'TDS Calculator', path: '/tools/business-tax/tds-calculator' },
  { name: 'Business Valuation', path: '/tools/business-tax/business-valuation' },

  // Loans & EMI
  { name: 'Loan Calculator', path: '/tools/loans-emi/loan-calculator' },
  { name: 'EMI Calculator', path: '/tools/loans-emi/emi-calculator' },
  { name: 'Loan Compare', path: '/tools/loans-emi/loan-compare' },
  { name: 'DTI Calculator', path: '/tools/loans-emi/dti-calculator' },
  { name: 'LTV Calculator', path: '/tools/loans-emi/ltv-calculator' },
  { name: 'Standard Calculator', path: '/tools/loans-emi/standard-calculator' },

  // Investments
  { name: 'FD Calculator', path: '/tools/investments/fd-calculator' },
  { name: 'RD Calculator', path: '/tools/investments/rd-calculator' },
  { name: 'SIP Calculator', path: '/tools/investments/sip-calculator' },
  { name: 'Gold & Silver Rates', path: '/tools/investments/precious-metals-calculator' },

  // Utilities
  { name: 'Universal Unit Converter', path: '/tools/utilities/unit-converter' },
  { name: 'Currency Calculator', path: '/tools/utilities/currency-calculator' },
  { name: 'Percentage Calculator', path: '/tools/utilities/percentage-calculator' },
  { name: 'Value of %', path: '/tools/utilities/value-of-percentage' },
  { name: 'DOB Calculator', path: '/tools/utilities/dob-calculator' },
  { name: 'Find Day', path: '/tools/utilities/find-day-calculator' },
  { name: 'Startup Name Checker', path: '/tools/utilities/startup-name-checker' },
  { name: 'Subscription Optimizer', path: '/tools/utilities/subscription-optimizer' },
  { name: 'Weighted Decision Matrix', path: '/tools/utilities/decision-matrix' },
  { name: 'Time-Boxer Planner', path: '/tools/utilities/time-boxer' },
  { name: 'FIRE Calculator', path: '/tools/utilities/fire-calculator' },
  { name: 'BMI & Nutrition Planner', path: '/tools/utilities/fitness-nutrition-planner' },
  { name: 'Body Fat % Calculator', path: '/tools/utilities/body-fat-calculator' },

  // Developer Toolkit
  { name: 'JSON Formatter', path: '/tools/dev-toolkit/json-formatter' },
  { name: 'JSON Minifier', path: '/tools/dev-toolkit/json-minifier' },
  { name: 'JSON Validator', path: '/tools/dev-toolkit/json-validator' },
  { name: 'JSON Comparator', path: '/tools/dev-toolkit/json-comparator' },
  { name: 'JSON to CSV', path: '/tools/dev-toolkit/json-to-csv' },
  { name: 'JSON to XML', path: '/tools/dev-toolkit/json-to-xml' },
  { name: 'JSON Path Finder', path: '/tools/dev-toolkit/json-path-finder' },
  { name: 'JSON Flattener', path: '/tools/dev-toolkit/json-flattener' },
  { name: 'Text Diff Checker', path: '/tools/dev-toolkit/text-diff-checker' },
  { name: 'Code Diff', path: '/tools/dev-toolkit/code-diff-checker' },
  { name: 'File Comparator', path: '/tools/dev-toolkit/file-content-comparator' },
  { name: 'Duplicate Finder', path: '/tools/dev-toolkit/duplicate-line-finder' },
  { name: 'Word Frequency', path: '/tools/dev-toolkit/word-frequency-counter' },
  { name: 'Base64 Tool', path: '/tools/dev-toolkit/base64-tool' },
  { name: 'JWT Decoder', path: '/tools/dev-toolkit/jwt-decoder' },
  { name: 'URL Encoder/Decoder', path: '/tools/dev-toolkit/url-encoder-decoder' },
  { name: 'Image to Base64', path: '/tools/dev-toolkit/image-to-base64' },
  { name: 'SQL Formatter', path: '/tools/dev-toolkit/sql-formatter' },
  { name: 'CSV to JSON', path: '/tools/dev-toolkit/csv-to-json' },
  { name: 'String Case Convert', path: '/tools/dev-toolkit/string-case-converter' },
  { name: 'Unix Timestamp', path: '/tools/dev-toolkit/unix-timestamp-converter' },
  { name: 'Hash Generator', path: '/tools/dev-toolkit/hash-generator' },
  { name: 'Password Checker', path: '/tools/dev-toolkit/password-strength-checker' },
  { name: 'UUID Generator', path: '/tools/dev-toolkit/uuid-generator' },
  { name: 'Token Generator', path: '/tools/dev-toolkit/random-token-generator' },
  { name: 'SSL Cert Checker', path: '/tools/dev-toolkit/ssl-cert-checker' },
  { name: 'Color Converter', path: '/tools/dev-toolkit/color-converter' },
  { name: 'Regex Tester', path: '/tools/dev-toolkit/regex-tester' },
  { name: 'Cron Builder', path: '/tools/dev-toolkit/cron-expression-builder' },
  { name: 'Code Syntax Checker', path: '/tools/dev-toolkit/code-syntax-checker' },
];

const ALL_TEST_PAGES = [
  ...CORE_ROUTES,
  ...SECTION_DASHBOARDS,
  ...PDF_WORKSPACES,
  ...TOOL_ROUTES,
];

async function run() {
  console.log(`=====================================================================`);
  console.log(`🚀 STARTING EXHAUSTIVE MOBILE TEST SUITE (${ALL_TEST_PAGES.length} PAGES & TOOLS)`);
  console.log(`=====================================================================`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=390,844']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });

  // 1. Authenticate with Demo User
  console.log('Authenticating session via /login...');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const demoBtn = btns.find(b => b.textContent && b.textContent.includes('Demo User'));
    if (demoBtn) demoBtn.click();
  });
  await sleep(200);
  await page.click('button[type="submit"]');
  await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 5000 }).catch(() => {});
  await sleep(500);

  const results = [];
  let passedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < ALL_TEST_PAGES.length; i++) {
    const item = ALL_TEST_PAGES[i];
    const fullUrl = `${BASE_URL}${item.path}`;

    try {
      await page.goto(fullUrl, { waitUntil: 'networkidle2', timeout: 8000 });
      await sleep(250);

      // Evaluate mobile metrics & interactive buttons
      const metrics = await page.evaluate(() => {
        const sw = document.documentElement.scrollWidth;
        const iw = window.innerWidth;
        const bsw = document.body ? document.body.scrollWidth : sw;
        const buttons = document.querySelectorAll('button, a.btn, input[type="button"], input[type="submit"]');
        const inputs = document.querySelectorAll('input:not([type="hidden"]), select, textarea');
        
        return {
          scrollWidth: sw,
          innerWidth: iw,
          bodyScrollWidth: bsw,
          buttonCount: buttons.length,
          inputCount: inputs.length,
          hasOverflow: sw > iw || bsw > iw
        };
      });

      const overflowPx = Math.max(0, metrics.scrollWidth - metrics.innerWidth);
      const isPass = !metrics.hasOverflow;

      if (isPass) {
        passedCount++;
      } else {
        failedCount++;
        // Save screenshot of failure
        const fname = `overflow_err_${i + 1}_${item.path.replace(/\//g, '_')}.png`;
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, fname) });
        console.warn(`❌ [FAIL] ${item.name} (${item.path}): Overflow by ${overflowPx}px! Saved ${fname}`);
      }

      console.log(`[${i + 1}/${ALL_TEST_PAGES.length}] ${isPass ? '✅' : '❌'} ${item.name} (${item.path}) | Width: ${metrics.innerWidth}px, Scroll: ${metrics.scrollWidth}px, Buttons: ${metrics.buttonCount}, Inputs: ${metrics.inputCount}`);

      results.push({
        idx: i + 1,
        name: item.name,
        path: item.path,
        viewportWidth: metrics.innerWidth,
        scrollWidth: metrics.scrollWidth,
        overflowPx,
        buttonCount: metrics.buttonCount,
        inputCount: metrics.inputCount,
        status: isPass ? 'PASS' : 'FAIL'
      });

    } catch (err) {
      console.error(`Error testing ${item.name} (${item.path}):`, err.message);
      results.push({
        idx: i + 1,
        name: item.name,
        path: item.path,
        error: err.message,
        status: 'ERROR'
      });
      failedCount++;
    }
  }

  await browser.close();

  console.log(`\n=====================================================================`);
  console.log(`🏁 TEST EXECUTION COMPLETE!`);
  console.log(`Total Pages & Tools Tested: ${ALL_TEST_PAGES.length}`);
  console.log(`✅ Passed (0px overflow): ${passedCount}`);
  console.log(`❌ Failed: ${failedCount}`);
  console.log(`=====================================================================`);

  // Write detailed JSON report to scratch directory
  const reportPath = path.join(SCREENSHOT_DIR, '..', 'exhaustive_mobile_test_report.json');
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2), 'utf8');
  console.log(`Saved full report to ${reportPath}`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

run().catch(err => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});

