import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { api, getStoredUser, clearStoredToken } from '../services/api';
import { CommandPaletteModal } from './CommandPaletteModal';
import type { UserProfile } from '../types';

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [showAllTools, setShowAllTools] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(getStoredUser());
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [showChangePwdModal, setShowChangePwdModal] = useState(false);
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confPwd, setConfPwd] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  // Global Ctrl+K / Cmd+K Command Palette Shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync stored user across route changes and 401/storage events
  useEffect(() => {
    setCurrentUser(getStoredUser());
  }, [location.pathname]);

  useEffect(() => {
    const handleAuthSync = () => {
      setCurrentUser(getStoredUser());
    };
    window.addEventListener('kuwy-auth-unauthorized', handleAuthSync);
    window.addEventListener('storage', handleAuthSync);
    return () => {
      window.removeEventListener('kuwy-auth-unauthorized', handleAuthSync);
      window.removeEventListener('storage', handleAuthSync);
    };
  }, []);

  // Close menus on route change or click outside
  useEffect(() => {
    setShowAllTools(false);
    setAdminMenuOpen(false);
    setUserDropdownOpen(false);
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setShowAllTools(false);
        setAdminMenuOpen(false);
        setUserDropdownOpen(false);
        setMobileNavOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToolClick = (path: string) => {
    setShowAllTools(false);
    setMobileNavOpen(false);
    navigate(path);
  };

  return (
    <header
      className="sticky-top kuwy-frozen-header w-100"
      ref={navRef}
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 1060,
        backgroundColor: '#ffffff',
        borderBottom: '1px solid #e5e7eb',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.05)',
      }}
    >
      <nav className="navbar navbar-expand-lg kuwy-navbar py-2 px-lg-4 px-3">
        <div className="container-fluid px-0">
          {/* Brand Logo: Kuwy Tools with Modern Emblem */}
          <NavLink className="navbar-brand d-flex align-items-center gap-2 text-decoration-none py-0 me-3 me-xl-4" to="/">
            <div
              className="d-flex align-items-center justify-content-center text-white"
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '9px',
                background: 'linear-gradient(135deg, #e5322d 0%, #b91c1c 100%)',
                fontSize: '1rem',
                boxShadow: '0 3px 10px rgba(229, 50, 45, 0.3)',
                transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <i className="bi bi-stack"></i>
            </div>
            <span className="kuwy-brand-text d-flex align-items-center">
              <span className="text-dark">Kuwy</span>
              <span className="text-danger ms-1">Tools</span>
            </span>
          </NavLink>

          <button
            className="navbar-toggler border rounded-2 p-2 d-lg-none bg-light"
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
          >
            <i className={`bi bi-${mobileNavOpen ? 'x-lg' : 'list'} fs-4 text-dark`}></i>
          </button>

          <div
            className={`navbar-collapse ${mobileNavOpen ? 'show d-block mt-2 mt-lg-0' : 'd-none d-lg-flex align-items-lg-center justify-content-lg-between'
              }`}
            id="navbarContent"
          >
            {/* Main Primary Navigation (4 Core Pillars — Single Line, Never Wraps) */}
            <ul className="navbar-nav me-auto mb-2 mb-lg-0 gap-1 gap-xl-2 align-items-lg-center flex-lg-nowrap">
              {/* 1. Home Link */}
              <li className="nav-item">
                <NavLink
                  className={({ isActive }) => `kuwy-nav-link ${isActive ? 'active' : ''}`}
                  to="/"
                  end
                  onClick={() => setMobileNavOpen(false)}
                >
                  <i className="bi bi-house-door-fill text-slate-600"></i>
                  <span>Home</span>
                </NavLink>
              </li>

              {/* 2. Document OCR */}
              <li className="nav-item">
                <NavLink
                  className={({ isActive }) => `kuwy-nav-link ${isActive ? 'active' : ''}`}
                  to="/ocr"
                  onClick={() => setMobileNavOpen(false)}
                >
                  <i className="bi bi-file-earmark-person-fill text-danger"></i>
                  <span>Document OCR</span>
                </NavLink>
              </li>

              {/* 3. ALL PDF TOOLS Mega-Menu Trigger */}
              <li className="nav-item position-relative">
                <button
                  type="button"
                  className={`kuwy-nav-link ${showAllTools || location.pathname.startsWith('/pdf-tools') ? 'active' : ''
                    }`}
                  onClick={() => {
                    setShowAllTools(!showAllTools);
                    setAdminMenuOpen(false);
                    setUserDropdownOpen(false);
                  }}
                >
                  <i className="bi bi-file-earmark-pdf-fill text-danger"></i>
                  <span>All PDF Tools</span>
                  <i
                    className={`bi bi-chevron-${showAllTools ? 'up' : 'down'}`}
                    style={{ fontSize: '0.68rem', transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)' }}
                  ></i>
                </button>
              </li>

              {/* 4. Business & Dev Suite */}
              <li className="nav-item">
                <NavLink
                  className={({ isActive }) => `kuwy-nav-link ${isActive ? 'active' : ''}`}
                  to="/tools"
                  onClick={() => setMobileNavOpen(false)}
                >
                  <i className="bi bi-cpu-fill text-primary"></i>
                  <span>Business &amp; Dev Suite</span>
                </NavLink>
              </li>
            </ul>

            {/* Right Side Utilities & User Actions (Single Row on Desktop, Never Wraps) */}
            <div className="kuwy-right-actions">
              {/* Global Quick-Jump Command Palette Launcher (Ctrl+K) */}
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="btn btn-sm bg-slate-50 border text-slate-700 kuwy-action-pill"
                title="Global Quick-Jump Search (Ctrl+K)"
              >
                <i className="bi bi-search text-danger"></i>
                <span>Quick Jump</span>
                <kbd
                  className="bg-white text-slate-700 border px-2 py-0 rounded font-monospace"
                  style={{ fontSize: '0.66rem', lineHeight: 1.35 }}
                >
                  Ctrl K
                </kbd>
              </button>

              {/* Admin Console Quick-Switch Dropdown (ROLE_ADMIN Only — Prevents Header Crowding) */}
              {currentUser?.role === 'ROLE_ADMIN' && (
                <div className="position-relative flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAdminMenuOpen(!adminMenuOpen);
                      setUserDropdownOpen(false);
                      setShowAllTools(false);
                    }}
                    className={`btn btn-sm kuwy-action-pill ${['/documents', '/audit', '/admin/users', '/api-docs'].some((p) =>
                      location.pathname.startsWith(p)
                    )
                        ? 'btn-danger text-white shadow-xs'
                        : 'btn-outline-danger bg-white'
                      }`}
                  >
                    <i className="bi bi-shield-lock-fill"></i>
                    <span>Admin Console</span>
                    <i
                      className={`bi bi-chevron-${adminMenuOpen ? 'up' : 'down'}`}
                      style={{ fontSize: '0.65rem' }}
                    ></i>
                  </button>

                  {adminMenuOpen && (
                    <div className="kuwy-floating-dropdown">
                      <div className="d-flex align-items-center justify-content-between px-2 pb-2 mb-2 border-bottom">
                        <span className="kuwy-dropdown-section-label p-0">Enterprise Admin Console</span>
                        <span
                          className="badge bg-danger-subtle text-danger border border-danger-subtle rounded-pill font-monospace"
                          style={{ fontSize: '0.62rem' }}
                        >
                          ROLE_ADMIN
                        </span>
                      </div>
                      <div className="kuwy-dropdown-list">
                        <NavLink
                          to="/admin/users"
                          className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                          onClick={() => setAdminMenuOpen(false)}
                        >
                          <div className="kuwy-dropdown-icon icon-red">
                            <i className="bi bi-shield-lock-fill"></i>
                          </div>
                          <div className="kuwy-dropdown-item-text">
                            <span className="kuwy-dropdown-item-title">Admin Users, API Keys &amp; Metrics</span>
                            <span className="kuwy-dropdown-item-sub">Sessions, M2M keys &amp; DPDP purge</span>
                          </div>
                        </NavLink>
                        <NavLink
                          to="/documents"
                          className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                          onClick={() => setAdminMenuOpen(false)}
                        >
                          <div className="kuwy-dropdown-icon icon-blue">
                            <i className="bi bi-folder2-open"></i>
                          </div>
                          <div className="kuwy-dropdown-item-text">
                            <span className="kuwy-dropdown-item-title">Document Repository</span>
                            <span className="kuwy-dropdown-item-sub">All OCR uploads &amp; KYC records</span>
                          </div>
                        </NavLink>
                        <NavLink
                          to="/audit"
                          className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                          onClick={() => setAdminMenuOpen(false)}
                        >
                          <div className="kuwy-dropdown-icon icon-amber">
                            <i className="bi bi-activity"></i>
                          </div>
                          <div className="kuwy-dropdown-item-text">
                            <span className="kuwy-dropdown-item-title">Audit &amp; Activity Track</span>
                            <span className="kuwy-dropdown-item-sub">Security &amp; event timeline</span>
                          </div>
                        </NavLink>
                        <NavLink
                          to="/api-docs"
                          className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                          onClick={() => setAdminMenuOpen(false)}
                        >
                          <div className="kuwy-dropdown-icon icon-emerald">
                            <i className="bi bi-code-slash"></i>
                          </div>
                          <div className="kuwy-dropdown-item-text">
                            <span className="kuwy-dropdown-item-title">Developer API Docs</span>
                            <span className="kuwy-dropdown-item-sub">REST endpoints &amp; Swagger spec</span>
                          </div>
                        </NavLink>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Auth Buttons or User Profile Dropdown */}
              {currentUser ? (
                <div className="position-relative flex-shrink-0">
                  <button
                    className={`btn btn-sm kuwy-profile-trigger ${userDropdownOpen ? 'active' : ''}`}
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(!userDropdownOpen);
                      setAdminMenuOpen(false);
                      setShowAllTools(false);
                    }}
                  >
                    <div
                      className="rounded-circle bg-danger text-white d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                      style={{ width: '26px', height: '26px', fontSize: '0.75rem' }}
                    >
                      {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <span className="small fw-bold text-slate-900">{currentUser.name}</span>
                    <i
                      className={`bi bi-chevron-${userDropdownOpen ? 'up' : 'down'} text-muted`}
                      style={{ fontSize: '0.65rem' }}
                    ></i>
                  </button>

                  {userDropdownOpen && (
                    <div className="kuwy-floating-dropdown">
                      {/* Profile Header Card */}
                      <div className="kuwy-dropdown-profile-card">
                        <div className="kuwy-dropdown-avatar">
                          {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                        </div>
                        <div className="min-w-0 flex-grow-1">
                          <div className="fw-bold text-slate-900 text-truncate" style={{ fontSize: '0.9rem', lineHeight: 1.25 }}>
                            {currentUser.name}
                          </div>
                          <div className="text-muted text-truncate" style={{ fontSize: '0.74rem', marginTop: '2px' }}>
                            {currentUser.email}
                          </div>
                          <span
                            className="badge bg-danger-subtle text-danger border border-danger-subtle rounded-pill mt-1 font-monospace"
                            style={{ fontSize: '0.62rem', padding: '3px 8px' }}
                          >
                            {currentUser.role}
                          </span>
                        </div>
                      </div>

                      {currentUser.role === 'ROLE_ADMIN' && (
                        <>
                          <div className="kuwy-dropdown-section-label">Administration</div>
                          <div className="kuwy-dropdown-list">
                            <NavLink
                              to="/admin/users"
                              className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                              onClick={() => setUserDropdownOpen(false)}
                            >
                              <div className="kuwy-dropdown-icon icon-red">
                                <i className="bi bi-shield-lock-fill"></i>
                              </div>
                              <div className="kuwy-dropdown-item-text">
                                <span className="kuwy-dropdown-item-title">Admin Users, API Keys &amp; Metrics</span>
                                <span className="kuwy-dropdown-item-sub">Sessions, M2M keys &amp; DPDP purge</span>
                              </div>
                            </NavLink>
                            <NavLink
                              to="/documents"
                              className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                              onClick={() => setUserDropdownOpen(false)}
                            >
                              <div className="kuwy-dropdown-icon icon-blue">
                                <i className="bi bi-folder2-open"></i>
                              </div>
                              <div className="kuwy-dropdown-item-text">
                                <span className="kuwy-dropdown-item-title">Document Repository</span>
                                <span className="kuwy-dropdown-item-sub">All OCR uploads &amp; KYC records</span>
                              </div>
                            </NavLink>
                            <NavLink
                              to="/audit"
                              className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                              onClick={() => setUserDropdownOpen(false)}
                            >
                              <div className="kuwy-dropdown-icon icon-amber">
                                <i className="bi bi-activity"></i>
                              </div>
                              <div className="kuwy-dropdown-item-text">
                                <span className="kuwy-dropdown-item-title">Audit &amp; Activity Track</span>
                                <span className="kuwy-dropdown-item-sub">Security &amp; event timeline</span>
                              </div>
                            </NavLink>
                            <NavLink
                              to="/api-docs"
                              className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                              onClick={() => setUserDropdownOpen(false)}
                            >
                              <div className="kuwy-dropdown-icon icon-emerald">
                                <i className="bi bi-code-slash"></i>
                              </div>
                              <div className="kuwy-dropdown-item-text">
                                <span className="kuwy-dropdown-item-title">Developer API Docs</span>
                                <span className="kuwy-dropdown-item-sub">REST endpoints &amp; Swagger spec</span>
                              </div>
                            </NavLink>
                          </div>
                          <div className="kuwy-dropdown-divider"></div>
                        </>
                      )}

                      <div className="kuwy-dropdown-section-label">Workspace &amp; Account</div>
                      <div className="kuwy-dropdown-list">
                        <NavLink
                          to="/my-documents"
                          className={({ isActive }) => `kuwy-dropdown-item ${isActive ? 'active' : ''}`}
                          onClick={() => setUserDropdownOpen(false)}
                        >
                          <div className="kuwy-dropdown-icon icon-indigo">
                            <i className="bi bi-clock-history"></i>
                          </div>
                          <div className="kuwy-dropdown-item-text">
                            <span className="kuwy-dropdown-item-title">My Uploads &amp; PDF Jobs</span>
                            <span className="kuwy-dropdown-item-sub">Personal OCR &amp; PDF job history</span>
                          </div>
                        </NavLink>
                        <button
                          type="button"
                          className="kuwy-dropdown-item"
                          onClick={() => {
                            setUserDropdownOpen(false);
                            setShowChangePwdModal(true);
                          }}
                        >
                          <div className="kuwy-dropdown-icon icon-slate">
                            <i className="bi bi-key-fill"></i>
                          </div>
                          <div className="kuwy-dropdown-item-text">
                            <span className="kuwy-dropdown-item-title">Change Password</span>
                            <span className="kuwy-dropdown-item-sub">Update your @kuwy.in credentials</span>
                          </div>
                        </button>
                      </div>

                      <div className="kuwy-dropdown-divider"></div>

                      <button
                        type="button"
                        className="kuwy-dropdown-item kuwy-dropdown-item-danger"
                        onClick={async () => {
                          await api.logout();
                          clearStoredToken();
                          setCurrentUser(null);
                          setUserDropdownOpen(false);
                          navigate('/login');
                        }}
                      >
                        <div className="kuwy-dropdown-icon icon-red">
                          <i className="bi bi-box-arrow-right"></i>
                        </div>
                        <div className="kuwy-dropdown-item-text">
                          <span className="kuwy-dropdown-item-title">Sign Out</span>
                          <span className="kuwy-dropdown-item-sub">End your active session</span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="d-flex align-items-center gap-2 flex-shrink-0">
                  <NavLink
                    to="/login"
                    className="btn btn-sm text-dark fw-bold px-3 text-decoration-none"
                    style={{ fontSize: '0.84rem', whiteSpace: 'nowrap' }}
                  >
                    Login
                  </NavLink>

                  <NavLink
                    to="/signup"
                    className="btn kuwy-nav-btn-signup text-decoration-none text-white"
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    Sign up
                  </NavLink>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Backdrop for open mega menu */}
      {showAllTools && (
        <div
          className="kuwy-mega-backdrop"
          onClick={() => setShowAllTools(false)}
        />
      )}

      {/* ======================================================================
          Mega-Menu: "ALL PDF TOOLS" (6 Columns, Only 100% Working Tools)
          ====================================================================== */}
      {showAllTools && (
        <div className="kuwy-mega-menu">
          <div className="d-flex d-lg-none align-items-center justify-content-between pb-2 mb-3 border-bottom">
            <span className="fw-bold small text-dark d-flex align-items-center gap-2">
              <i className="bi bi-file-earmark-pdf-fill text-danger"></i>
              <span>All PDF Tools</span>
            </span>
            <button
              type="button"
              className="btn btn-sm btn-light border rounded-pill px-3 py-1 d-inline-flex align-items-center gap-1 fw-semibold text-secondary"
              onClick={() => setShowAllTools(false)}
              aria-label="Close PDF Tools menu"
            >
              <i className="bi bi-x-lg" style={{ fontSize: '0.72rem' }}></i>
              <span style={{ fontSize: '0.75rem' }}>Close</span>
            </button>
          </div>
          <div className="row g-3 row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-6">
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
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/organize-pdf')}>
                  <i className="bi bi-arrow-down-up text-danger"></i>
                  <span>Organize PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/extract-pages')}>
                  <i className="bi bi-file-earmark-arrow-up text-danger"></i>
                  <span>Extract pages</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/rotate')}>
                  <i className="bi bi-arrow-repeat text-danger"></i>
                  <span>Rotate PDF</span>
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
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/compress-image')}>
                  <i className="bi bi-arrows-angle-contract text-success"></i>
                  <span>Compress Image</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/image-to-text')}>
                  <i className="bi bi-file-earmark-font text-success"></i>
                  <span>Image to Text</span>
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
                <div className="kuwy-menu-item active-red" onClick={() => handleToolClick('/pdf-tools/word-to-pdf')}>
                  <i className="bi bi-file-earmark-word text-primary"></i>
                  <span>WORD to PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/html-to-pdf')}>
                  <i className="bi bi-code-slash text-danger"></i>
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
              </div>
            </div>

            {/* Col 5: Edit PDF */}
            <div className="col">
              <div className="kuwy-menu-col-header">Edit PDF</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/edit-pdf')}>
                  <i className="bi bi-pencil-square text-secondary"></i>
                  <span>Edit PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/crop-pdf')}>
                  <i className="bi bi-crop text-secondary"></i>
                  <span>Crop PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/watermark')}>
                  <i className="bi bi-badge-ad text-secondary"></i>
                  <span>Add watermark</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/page-numbers')}>
                  <i className="bi bi-123 text-secondary"></i>
                  <span>Page numbers</span>
                </div>
              </div>
            </div>

            {/* Col 6: PDF Security */}
            <div className="col">
              <div className="kuwy-menu-col-header">PDF Security</div>
              <div className="d-flex flex-column gap-1">
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/protect')}>
                  <i className="bi bi-shield-lock text-primary"></i>
                  <span>Protect PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/unlock')}>
                  <i className="bi bi-unlock text-primary"></i>
                  <span>Unlock PDF</span>
                </div>
                <div className="kuwy-menu-item" onClick={() => handleToolClick('/pdf-tools/pipeline')}>
                  <i className="bi bi-diagram-3-fill text-danger"></i>
                  <span>Multi-Step Pipeline</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Quick-Jump Command Palette Modal */}
      <CommandPaletteModal isOpen={cmdOpen} onClose={() => setCmdOpen(false)} />

      {/* Self-Service Change Password Modal */}
      {showChangePwdModal && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center px-3"
          style={{ zIndex: 2060, backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => setShowChangePwdModal(false)}
        >
          <div
            className="bg-white rounded-4 shadow-lg border p-4 w-100"
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h6 className="fw-bold text-slate-900 mb-0">
                <i className="bi bi-key-fill text-danger me-2"></i> Change Account Password
              </h6>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowChangePwdModal(false)}
              ></button>
            </div>
            {pwdFeedback && (
              <div
                className={`alert py-2 px-3 small mb-3 ${pwdFeedback.type === 'success' ? 'alert-success' : 'alert-danger'
                  }`}
              >
                {pwdFeedback.text}
              </div>
            )}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newPwd.length < 6 || newPwd !== confPwd) {
                  setPwdFeedback({
                    type: 'error',
                    text: 'New password must be at least 6 characters and match confirmation.',
                  });
                  return;
                }
                setChangingPwd(true);
                setPwdFeedback(null);
                try {
                  const res = await api.changePassword({
                    currentPassword: currPwd,
                    newPassword: newPwd,
                    confirmPassword: confPwd,
                  });
                  setPwdFeedback({ type: 'success', text: res.message });
                  setCurrPwd('');
                  setNewPwd('');
                  setConfPwd('');
                  setTimeout(() => {
                    setShowChangePwdModal(false);
                    setPwdFeedback(null);
                  }, 1200);
                } catch (err: any) {
                  setPwdFeedback({
                    type: 'error',
                    text: err?.response?.data?.message || 'Failed to update password.',
                  });
                } finally {
                  setChangingPwd(false);
                }
              }}
            >
              <div className="mb-3">
                <label className="form-label small fw-bold">Current Password</label>
                <input
                  type="password"
                  className="form-control form-control-sm"
                  value={currPwd}
                  onChange={(e) => setCurrPwd(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-bold">New Password (min 6 chars)</label>
                <input
                  type="password"
                  className="form-control form-control-sm"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-bold">Confirm New Password</label>
                <input
                  type="password"
                  className="form-control form-control-sm"
                  value={confPwd}
                  onChange={(e) => setConfPwd(e.target.value)}
                  required
                />
              </div>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary w-50 rounded-pill fw-semibold"
                  onClick={() => setShowChangePwdModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={changingPwd}
                  className="btn btn-sm btn-danger w-50 rounded-pill fw-bold"
                >
                  {changingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
