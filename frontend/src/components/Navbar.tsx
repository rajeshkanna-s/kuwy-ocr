import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [showAllTools, setShowAllTools] = useState(false);
  const [showConvertMenu, setShowConvertMenu] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  // Close menus on route change or click outside
  useEffect(() => {
    setShowAllTools(false);
    setShowConvertMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setShowAllTools(false);
        setShowConvertMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToolClick = (path: string) => {
    setShowAllTools(false);
    setShowConvertMenu(false);
    navigate(path);
  };

  return (
    <header className="sticky-top" ref={navRef}>
      <nav className="navbar navbar-expand-lg kuwy-navbar py-2 px-lg-4 px-3">
        <div className="container-fluid px-0">
          {/* Brand Logo: Kuwy Tools (iLovePDF Style) */}
          <NavLink className="navbar-brand d-flex align-items-center text-decoration-none py-0 me-3 me-xl-4" to="/pdf-tools">
            <span className="kuwy-brand-text d-flex align-items-center">
              Kuwy<span className="kuwy-brand-heart">❤</span>Tools
            </span>
          </NavLink>

          <button
            className="navbar-toggler border-0 p-1"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#navbarContent"
          >
            <i className="bi bi-list fs-3 text-dark"></i>
          </button>

          <div className="collapse navbar-collapse" id="navbarContent">
            {/* Main Menu Links (Screenshot 1 & 2 Exact Match) */}
            <ul className="navbar-nav me-auto mb-2 mb-lg-0 gap-1 align-items-center">
              <li className="nav-item">
                <NavLink
                  className={({ isActive }) => `kuwy-nav-link ${isActive ? 'active' : ''}`}
                  to="/pdf-tools/merge"
                >
                  Merge PDF
                </NavLink>
              </li>

              <li className="nav-item">
                <NavLink
                  className={({ isActive }) => `kuwy-nav-link ${isActive ? 'active' : ''}`}
                  to="/pdf-tools/split"
                >
                  Split PDF
                </NavLink>
              </li>

              <li className="nav-item">
                <NavLink
                  className={({ isActive }) => `kuwy-nav-link ${isActive ? 'active' : ''}`}
                  to="/pdf-tools/compress"
                >
                  Compress PDF
                </NavLink>
              </li>

              {/* CONVERT PDF Dropdown Trigger (Screenshot 2) */}
              <li className="nav-item position-relative">
                <button
                  type="button"
                  className={`kuwy-nav-link ${showConvertMenu ? 'active' : ''}`}
                  onClick={() => {
                    setShowConvertMenu(!showConvertMenu);
                    setShowAllTools(false);
                  }}
                >
                  <span>Convert PDF</span>
                  <i className={`bi bi-chevron-${showConvertMenu ? 'up' : 'down'} ms-1`} style={{ fontSize: '0.7rem' }}></i>
                </button>
              </li>

              {/* ALL PDF TOOLS Mega-Menu Trigger (Screenshot 1) */}
              <li className="nav-item position-relative">
                <button
                  type="button"
                  className={`kuwy-nav-link ${showAllTools ? 'active' : ''}`}
                  onClick={() => {
                    setShowAllTools(!showAllTools);
                    setShowConvertMenu(false);
                  }}
                >
                  <span>All PDF Tools</span>
                  <i className={`bi bi-chevron-${showAllTools ? 'up' : 'down'} ms-1`} style={{ fontSize: '0.7rem' }}></i>
                </button>
              </li>
            </ul>

            {/* Right Side Utilities & User Actions */}
            <div className="d-flex align-items-center gap-2 flex-wrap">
              {/* Document OCR & KYC Switcher Pill */}
              <NavLink
                to="/"
                className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-2 fw-semibold px-3 py-1 rounded-pill"
                style={{ fontSize: '0.78rem' }}
              >
                <i className="bi bi-file-earmark-person"></i>
                <span>Document OCR & KYC</span>
              </NavLink>

              <NavLink
                to="/documents"
                className="btn btn-sm btn-light border d-inline-flex align-items-center gap-1 fw-semibold px-3 py-1 rounded-pill text-muted"
                style={{ fontSize: '0.78rem' }}
              >
                <i className="bi bi-folder2-open"></i>
                <span>Repository</span>
              </NavLink>

              <span className="text-muted d-none d-lg-inline px-1">|</span>

              <button className="btn btn-sm text-dark fw-bold px-2" style={{ fontSize: '0.84rem' }}>
                Login
              </button>

              <button className="btn kuwy-nav-btn-signup">
                Sign up
              </button>

              <button className="btn btn-sm text-muted p-1 ms-1 d-none d-md-inline" title="Kuwy Apps">
                <i className="bi bi-grid-3x3-gap-fill fs-5"></i>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Backdrop for open menus */}
      {(showAllTools || showConvertMenu) && (
        <div
          className="kuwy-mega-backdrop"
          onClick={() => {
            setShowAllTools(false);
            setShowConvertMenu(false);
          }}
        />
      )}

      {/* ======================================================================
          Mega-Menu: "CONVERT PDF" (Screenshot 2 Replication)
          ====================================================================== */}
      {showConvertMenu && (
        <div className="kuwy-convert-menu">
          <div className="row g-4">
            {/* Column 1: CONVERT TO PDF */}
            <div className="col-6">
              <div className="kuwy-menu-col-header">Convert to PDF</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/images-to-pdf')}>
                  <i className="bi bi-images text-warning"></i>
                  <span>JPG to PDF</span>
                </div>
                {/* Active Red Highlighted Tool (Screenshot 2 Match!) */}
                <div className="kuwy-menu-item active-red" onClick={() => handleToolClick('/pdf-tools/word-to-pdf')}>
                  <i className="bi bi-file-earmark-word text-primary"></i>
                  <span>WORD to PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/word-to-pdf')}>
                  <i className="bi bi-file-earmark-slides text-danger"></i>
                  <span>POWERPOINT to PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/word-to-pdf')}>
                  <i className="bi bi-file-earmark-spreadsheet text-success"></i>
                  <span>EXCEL to PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-filetype-html text-warning"></i>
                  <span>HTML to PDF</span>
                </div>
              </div>
            </div>

            {/* Column 2: CONVERT FROM PDF */}
            <div className="col-6">
              <div className="kuwy-menu-col-header">Convert from PDF</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/pdf-to-images')}>
                  <i className="bi bi-file-earmark-image text-warning"></i>
                  <span>PDF to JPG</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-file-earmark-word text-primary"></i>
                  <span>PDF to WORD</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/pdf-to-images')}>
                  <i className="bi bi-file-earmark-slides text-danger"></i>
                  <span>PDF to POWERPOINT</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-file-earmark-spreadsheet text-success"></i>
                  <span>PDF to EXCEL</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/compress')}>
                  <i className="bi bi-file-earmark-check text-info"></i>
                  <span>PDF to PDF/A</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          Mega-Menu: "ALL PDF TOOLS" (7 Columns, Screenshot 1 Replication)
          ====================================================================== */}
      {showAllTools && (
        <div className="kuwy-mega-menu">
          <div className="row g-3">
            {/* Col 1: Organize PDF */}
            <div className="col">
              <div className="kuwy-menu-col-header">Organize PDF</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/merge')}>
                  <i className="bi bi-files text-danger"></i>
                  <span>Merge PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/split')}>
                  <i className="bi bi-scissors text-danger"></i>
                  <span>Split PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/delete-pages')}>
                  <i className="bi bi-file-earmark-x text-danger"></i>
                  <span>Remove pages</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/extract-pages')}>
                  <i className="bi bi-file-earmark-arrow-up text-danger"></i>
                  <span>Extract pages</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/rotate')}>
                  <i className="bi bi-arrow-repeat text-danger"></i>
                  <span>Organize PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-upc-scan text-danger"></i>
                  <span>Scan to PDF</span>
                </div>
              </div>
            </div>

            {/* Col 2: Optimize PDF */}
            <div className="col">
              <div className="kuwy-menu-col-header">Optimize PDF</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/compress')}>
                  <i className="bi bi-file-zip text-success"></i>
                  <span>Compress PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/compress')}>
                  <i className="bi bi-tools text-success"></i>
                  <span>Repair PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-eye text-success"></i>
                  <span>OCR PDF</span>
                </div>
              </div>
            </div>

            {/* Col 3: Convert to PDF */}
            <div className="col">
              <div className="kuwy-menu-col-header">Convert to PDF</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/images-to-pdf')}>
                  <i className="bi bi-images text-warning"></i>
                  <span>JPG to PDF</span>
                </div>
                {/* Active Red Highlighted Tool (Screenshot 1 Match!) */}
                <div className="kuwy-menu-item active-red" onClick={() => handleToolClick('/pdf-tools/word-to-pdf')}>
                  <i className="bi bi-file-earmark-word text-primary"></i>
                  <span>WORD to PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/word-to-pdf')}>
                  <i className="bi bi-file-earmark-slides text-danger"></i>
                  <span>POWERPOINT to PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/word-to-pdf')}>
                  <i className="bi bi-file-earmark-spreadsheet text-success"></i>
                  <span>EXCEL to PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-filetype-html text-warning"></i>
                  <span>HTML to PDF</span>
                </div>
              </div>
            </div>

            {/* Col 4: Convert from PDF */}
            <div className="col">
              <div className="kuwy-menu-col-header">Convert from PDF</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/pdf-to-images')}>
                  <i className="bi bi-file-earmark-image text-warning"></i>
                  <span>PDF to JPG</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-file-earmark-word text-primary"></i>
                  <span>PDF to WORD</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/pdf-to-images')}>
                  <i className="bi bi-file-earmark-slides text-danger"></i>
                  <span>PDF to POWERPOINT</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-file-earmark-spreadsheet text-success"></i>
                  <span>PDF to EXCEL</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/compress')}>
                  <i className="bi bi-file-earmark-check text-info"></i>
                  <span>PDF to PDF/A</span>
                </div>
              </div>
            </div>

            {/* Col 5: Edit PDF */}
            <div className="col">
              <div className="kuwy-menu-col-header">Edit PDF</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/rotate')}>
                  <i className="bi bi-arrow-repeat text-secondary"></i>
                  <span>Rotate PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/page-numbers')}>
                  <i className="bi bi-123 text-secondary"></i>
                  <span>Add page numbers</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/watermark')}>
                  <i className="bi bi-badge-ad text-secondary"></i>
                  <span>Add watermark</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/extract-pages')}>
                  <i className="bi bi-crop text-secondary"></i>
                  <span>Crop PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/watermark')}>
                  <i className="bi bi-pencil text-secondary"></i>
                  <span>Edit PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/watermark')}>
                  <i className="bi bi-ui-checks text-secondary"></i>
                  <span>PDF Forms</span>
                </div>
              </div>
            </div>

            {/* Col 6: PDF Security */}
            <div className="col">
              <div className="kuwy-menu-col-header">PDF Security</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/unlock')}>
                  <i className="bi bi-unlock text-primary"></i>
                  <span>Unlock PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/protect')}>
                  <i className="bi bi-shield-lock text-primary"></i>
                  <span>Protect PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/protect')}>
                  <i className="bi bi-pen text-primary"></i>
                  <span>Sign PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/protect')}>
                  <i className="bi bi-file-earmark-lock text-primary"></i>
                  <span>Redact PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-layout-split text-primary"></i>
                  <span>Compare PDF</span>
                </div>
              </div>
            </div>

            {/* Col 7: PDF Intelligence */}
            <div className="col">
              <div className="kuwy-menu-col-header">PDF Intelligence</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-stars text-purple" style={{ color: '#8b5cf6' }}></i>
                  <span>AI Summarizer</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-translate text-purple" style={{ color: '#8b5cf6' }}></i>
                  <span>Translate PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/ocr')}>
                  <i className="bi bi-markdown text-purple" style={{ color: '#8b5cf6' }}></i>
                  <span>PDF to Markdown</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
