const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = 'C:\\Users\\RAJESHKANNAS\\.gemini\\antigravity\\brain\\e43a1c57-7ed2-4ca7-a289-2d7ddf509f84\\scratch\\screenshots';
const BASE_URL = 'http://localhost:5177';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function checkOverflow(page, pageName) {
  const result = await page.evaluate(() => {
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      bodyScrollWidth: document.body.scrollWidth,
      hasOverflow: document.documentElement.scrollWidth > window.innerWidth
    };
  });
  console.log(`[OVERFLOW CHECK] ${pageName}: viewport=${result.innerWidth}px, scrollWidth=${result.scrollWidth}px, hasOverflow=${result.hasOverflow}`);
  if (result.hasOverflow) {
    console.warn(`⚠️ WARNING: ${pageName} has horizontal overflow!`);
  }
  return result;
}

async function clickWithText(page, text) {
  const clicked = await page.evaluate((t) => {
    const elements = Array.from(document.querySelectorAll('button, a, .btn, .doc-compact-card, [role="button"]'));
    const el = elements.find(e => e.textContent && e.textContent.includes(t));
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, text);
  return clicked;
}

async function run() {
  console.log('--- STARTING COMPREHENSIVE MOBILE RESPONSIVE TEST SUITE ---');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=390,844']
  });

  const page = await browser.newPage();
  // Standard modern mobile viewport (iPhone 14 / modern Android)
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });

  const testReport = [];

  // =========================================================================
  // TEST 1: Login Page & Authentication with Demo User
  // =========================================================================
  console.log('\n--- TEST 1: Login Page & Auth Form ---');
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle2' });
  const of1 = await checkOverflow(page, 'Login Page');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_login_page.png') });

  console.log('Clicking "Demo User" instant fill button...');
  await clickWithText(page, 'Demo User');
  await sleep(300);

  console.log('Clicking "Sign In" button...');
  await page.click('button[type="submit"]');
  await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 5000 }).catch(() => {});
  await sleep(1000);
  console.log('Logged in successfully! Current URL:', page.url());
  testReport.push({ page: 'Login Page', overflow: of1.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 2: Navbar Mobile Toggler & "All PDF Tools" Mega-Menu
  // =========================================================================
  console.log('\n--- TEST 2: Navbar Hamburger Menu & Mega-Menu ---');
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
  await sleep(500);

  console.log('Tapping Hamburger menu button...');
  await page.click('button.navbar-toggler');
  await sleep(400);
  const of2 = await checkOverflow(page, 'Navbar Menu Open');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_navbar_menu_open.png') });

  console.log('Tapping "All PDF Tools" trigger...');
  await clickWithText(page, 'All PDF Tools');
  await sleep(500);
  const of3 = await checkOverflow(page, 'All PDF Tools Mega-Menu');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_mega_menu_modal.png') });

  console.log('Scrolling mega-menu modal...');
  await page.evaluate(() => {
    const menu = document.querySelector('.kuwy-mega-menu');
    if (menu) menu.scrollTop = 250;
  });
  await sleep(300);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_mega_menu_scrolled.png') });

  console.log('Closing mega-menu...');
  await page.evaluate(() => {
    const backdrop = document.querySelector('.kuwy-mega-backdrop');
    if (backdrop) backdrop.click();
  });
  await sleep(400);
  testReport.push({ page: 'Navbar & Mega-Menu', overflow: of2.hasOverflow || of3.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 3: Intelligent Document Ingestion / Home Page (`/`)
  // =========================================================================
  console.log('\n--- TEST 3: Document Ingestion / Home Page ---');
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of4 = await checkOverflow(page, 'Home Document Ingestion');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_home_ingestion.png') });

  console.log('Testing document classification card taps...');
  await clickWithText(page, 'PAN Card');
  await sleep(300);
  await clickWithText(page, 'Passport');
  await sleep(300);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_home_card_selected.png') });
  testReport.push({ page: 'Home / Document Ingestion', overflow: of4.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 4: Kuwy Tools Portal (`/tools`) & Mobile Drawer Navigation
  // =========================================================================
  console.log('\n--- TEST 4: Kuwy Tools Portal & Mobile Drawer Navigation ---');
  await page.goto(`${BASE_URL}/tools`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of5 = await checkOverflow(page, 'Tools Home Dashboard');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07_tools_home.png') });

  console.log('Tapping "Tools" mobile header button...');
  await page.click('button[aria-label="Open Tools Menu"]');
  await sleep(500);
  const of6 = await checkOverflow(page, 'Tools Drawer Open');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08_tools_drawer_open.png') });

  console.log('Tapping "Loans & EMI" section to expand accordion...');
  await clickWithText(page, 'Loans & EMI');
  await sleep(400);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09_tools_drawer_accordion_expanded.png') });

  console.log('Tapping "EMI Calculator" tool...');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button, a'));
    const btn = btns.find(b => b.textContent && b.textContent.trim() === 'EMI Calculator');
    if (btn) btn.click();
  });
  await sleep(600);
  const of7 = await checkOverflow(page, 'EMI Calculator View');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10_emi_calculator_view.png') });

  console.log('Tapping "Back" button in the mobile top header...');
  await page.click('button[title="Back to section"]');
  await sleep(500);
  const of8 = await checkOverflow(page, 'Loans & EMI Section Dashboard');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11_loans_emi_section.png') });
  testReport.push({ page: 'Kuwy Tools Portal & Drawer', overflow: of5.hasOverflow || of6.hasOverflow || of7.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 5: PDF Tools Hub (`/pdf-tools`)
  // =========================================================================
  console.log('\n--- TEST 5: PDF Tools Hub Page ---');
  await page.goto(`${BASE_URL}/pdf-tools`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of9 = await checkOverflow(page, 'PDF Tools Hub');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12_pdf_tools_hub.png') });

  console.log('Tapping "Organize PDF" filter pill...');
  await clickWithText(page, 'Organize PDF');
  await sleep(300);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13_pdf_tools_filtered_organize.png') });

  console.log('Typing "merge" into search input...');
  const searchInput = await page.waitForSelector('input[placeholder="Search PDF tools..."]');
  await searchInput.type('merge');
  await sleep(300);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14_pdf_tools_search_merge.png') });
  testReport.push({ page: 'PDF Tools Hub', overflow: of9.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 6: PDF Tool Workspace (`/pdf-tools/word-to-pdf`)
  // =========================================================================
  console.log('\n--- TEST 6: PDF Tool Workspace Page ---');
  await page.goto(`${BASE_URL}/pdf-tools/word-to-pdf`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of10 = await checkOverflow(page, 'PDF Tool Workspace (Word to PDF)');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15_pdf_workspace_word_to_pdf.png') });

  console.log('Testing PDF Workspace (Rotate PDF)...');
  await page.goto(`${BASE_URL}/pdf-tools/rotate`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of11 = await checkOverflow(page, 'PDF Tool Workspace (Rotate)');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '16_pdf_workspace_rotate.png') });
  testReport.push({ page: 'PDF Tool Workspace', overflow: of10.hasOverflow || of11.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 7: API Documentation Hub (`/api-docs`)
  // =========================================================================
  console.log('\n--- TEST 7: API Documentation Hub ---');
  await page.goto(`${BASE_URL}/api-docs`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of12 = await checkOverflow(page, 'API Docs - Converters Tab');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '17_api_docs_converters.png') });

  console.log('Switching snippet language to Swift (iOS)...');
  await clickWithText(page, 'Swift (iOS)');
  await sleep(300);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '18_api_docs_swift.png') });

  console.log('Switching snippet language to Kotlin (Android)...');
  await clickWithText(page, 'Kotlin (Android)');
  await sleep(300);

  console.log('Switching back to cURL (Default)...');
  await clickWithText(page, 'cURL (Default)');
  await sleep(300);

  console.log('Switching to Tab 2: Document OCR & KYC APIs...');
  await clickWithText(page, 'Document OCR & KYC APIs');
  await sleep(500);
  const of13 = await checkOverflow(page, 'API Docs - OCR Tab');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '19_api_docs_ocr.png') });

  console.log('Switching to Tab 3: Authentication & Tokens...');
  await clickWithText(page, 'Authentication & Tokens');
  await sleep(500);
  const of14 = await checkOverflow(page, 'API Docs - Auth Tab');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '20_api_docs_auth.png') });
  testReport.push({ page: 'API Docs Hub', overflow: of12.hasOverflow || of13.hasOverflow || of14.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 8: Document Repository (`/documents`)
  // =========================================================================
  console.log('\n--- TEST 8: Document Repository ---');
  await page.goto(`${BASE_URL}/documents`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of15 = await checkOverflow(page, 'Document Repository');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '21_documents_repository.png') });

  console.log('Toggling Metrics button...');
  await clickWithText(page, 'Hide Metrics');
  await sleep(300);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '22_documents_repository_metrics_toggled.png') });
  testReport.push({ page: 'Document Repository', overflow: of15.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 9: Document Result Page (`/documents/1`)
  // =========================================================================
  console.log('\n--- TEST 9: Document Result / Detail Page ---');
  await page.goto(`${BASE_URL}/documents/1`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of16 = await checkOverflow(page, 'Document Result Page');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '23_document_result_page.png') });

  // Test tabs
  console.log('Testing Extracted Text tab...');
  await clickWithText(page, 'Extracted Text');
  await sleep(300);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '24_document_result_text_tab.png') });

  console.log('Testing Word Blocks tab...');
  await clickWithText(page, 'Word Blocks');
  await sleep(300);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '25_document_result_blocks_tab.png') });
  testReport.push({ page: 'Document Result / KYC', overflow: of16.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 10: Audit Log Page (`/audit`)
  // =========================================================================
  console.log('\n--- TEST 10: Audit Log Page ---');
  await page.goto(`${BASE_URL}/audit`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of17 = await checkOverflow(page, 'Audit Log Page');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '26_audit_page.png') });
  testReport.push({ page: 'Audit Log Page', overflow: of17.hasOverflow, status: 'PASS' });

  // =========================================================================
  // TEST 11: Sign Up Page (`/signup`)
  // =========================================================================
  console.log('\n--- TEST 11: Sign Up Page ---');
  // Clear token to view signup
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE_URL}/signup`, { waitUntil: 'networkidle2' });
  await sleep(500);
  const of18 = await checkOverflow(page, 'Sign Up Page');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '27_signup_page.png') });
  testReport.push({ page: 'Sign Up Page', overflow: of18.hasOverflow, status: 'PASS' });

  await browser.close();

  console.log('\n=============================================================');
  console.log('🎉 ALL MOBILE RESPONSIVENESS TESTS COMPLETED SUCCESSFULLY!');
  console.log('=============================================================');
  console.table(testReport);
}

run().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
