import React, { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { api, getStoredUser, clearStoredToken } from '../services/api';
import type { UserProfile } from '../types';

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [showAllTools, setShowAllTools] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(getStoredUser());
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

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
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setShowAllTools(false);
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
            className="navbar-toggler border rounded-2 p-1.5 d-lg-none bg-light"
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
          >
            <i className={`bi bi-${mobileNavOpen ? 'x-lg' : 'list'} fs-4 text-dark`}></i>
          </button>

          <div className={`navbar-collapse ${mobileNavOpen ? 'show d-block mt-2 mt-lg-0' : 'd-none d-lg-flex'}`} id="navbarContent">
            {/* Main Primary Navigation */}
            <ul className="navbar-nav me-auto mb-2 mb-lg-0 gap-1 align-items-lg-center">
              {/* Home Link */}
              <li className="nav-item">
                <NavLink
                  className={({ isActive }) =>
                    `kuwy-nav-link d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-pill ${isActive ? 'active fw-bold text-dark bg-slate-100' : 'text-slate-700'
                    }`
                  }
                  to="/"
                  end
                  onClick={() => setMobileNavOpen(false)}
                >
                  <i className="bi bi-house-door-fill text-slate-600"></i>
                  <span>Home</span>
                </NavLink>
              </li>

              {/* Document OCR & KYC (Primary Workspace) */}
              <li className="nav-item">
                <NavLink
                  className={({ isActive }) =>
                    `kuwy-nav-link d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-pill ${isActive ? 'active fw-bold text-danger bg-red-50' : 'text-slate-700'
                    }`
                  }
                  to="/ocr"
                  onClick={() => setMobileNavOpen(false)}
                >
                  <i className="bi bi-file-earmark-person-fill text-danger"></i>
                  <span>Document OCR & KYC</span>
                </NavLink>
              </li>

              {/* ALL PDF TOOLS Mega-Menu Trigger (Contains ALL 20 PDF Tools) */}
              <li className="nav-item position-relative">
                <button
                  type="button"
                  className={`kuwy-nav-link d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-pill ${showAllTools || location.pathname.startsWith('/pdf-tools') ? 'active fw-bold text-danger' : 'text-slate-700'
                    }`}
                  onClick={() => {
                    setShowAllTools(!showAllTools);
                    setMobileNavOpen(false);
                  }}
                >
                  <i className="bi bi-file-earmark-pdf-fill text-danger"></i>
                  <span>All PDF Tools</span>
                  <i
                    className={`bi bi-chevron-${showAllTools ? 'up' : 'down'} ms-1`}
                    style={{ fontSize: '0.68rem', transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)' }}
                  ></i>
                </button>
              </li>

              {/* Developer & Business Suite Link */}
              <li className="nav-item">
                <NavLink
                  className={({ isActive }) =>
                    `kuwy-nav-link d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-pill ${isActive ? 'active fw-bold text-primary' : 'text-slate-700'
                    }`
                  }
                  to="/tools"
                  onClick={() => setMobileNavOpen(false)}
                >
                  <i className="bi bi-cpu-fill text-primary"></i>
                  <span>Business & Dev Suite</span>
                </NavLink>
              </li>

              {/* Document Repository & Audit Track (Admin Only) */}
              {currentUser?.role === 'ROLE_ADMIN' && (
                <>
                  <li className="nav-item">
                    <NavLink
                      className={({ isActive }) =>
                        `kuwy-nav-link d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-pill ${isActive ? 'active fw-bold text-emerald' : 'text-slate-700'
                        }`
                      }
                      to="/documents"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      <i className="bi bi-folder2-open text-primary"></i>
                      <span>Repository</span>
                    </NavLink>
                  </li>
                  <li className="nav-item">
                    <NavLink
                      className={({ isActive }) =>
                        `kuwy-nav-link d-inline-flex align-items-center gap-1.5 px-3 py-1.5 rounded-pill ${isActive ? 'active fw-bold text-primary' : 'text-slate-700'
                        }`
                      }
                      to="/audit"
                      onClick={() => setMobileNavOpen(false)}
                    >
                      <i className="bi bi-activity text-warning"></i>
                      <span>Audit Track</span>
                    </NavLink>
                  </li>
                </>
              )}
            </ul>

            {/* Right Side Utilities & User Actions */}
            <div className="d-flex align-items-center gap-2 flex-wrap pt-2 pt-lg-0 border-top border-top-lg-0">
              {/* API Documentation Page Link (Admin Only) */}
              {currentUser?.role === 'ROLE_ADMIN' && (
                <>
                  <NavLink
                    to="/api-docs"
                    className={({ isActive }) =>
                      `btn btn-sm ${isActive ? 'btn-danger text-white shadow-xs' : 'btn-outline-danger'
                      } d-inline-flex align-items-center gap-1.5 fw-bold px-3 py-1 rounded-pill transition-all`
                    }
                    style={{ fontSize: '0.78rem' }}
                    onClick={() => setMobileNavOpen(false)}
                  >
                    <i className="bi bi-terminal-fill"></i>
                    <span>API Docs</span>
                  </NavLink>

                  <span className="text-muted d-none d-lg-inline px-1">|</span>
                </>
              )}

              {/* Auth Buttons or User Profile Dropdown */}
              {currentUser ? (
                <div className="dropdown position-relative">
                  <button
                    className="btn btn-sm d-flex align-items-center gap-2 border rounded-pill bg-white px-2 py-1 shadow-xs"
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  >
                    <div
                      className="rounded-circle bg-danger text-white d-flex align-items-center justify-content-center fw-bold"
                      style={{ width: '26px', height: '26px', fontSize: '0.75rem' }}
                    >
                      {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <span className="small fw-bold text-dark d-none d-sm-inline">{currentUser.name}</span>
                    <i className="bi bi-chevron-down text-muted" style={{ fontSize: '0.65rem' }}></i>
                  </button>

                  {userDropdownOpen && (
                    <div
                      className="dropdown-menu show shadow-md border p-2 position-static position-lg-absolute end-0 mt-2 mt-lg-1 w-100 animate-fade-in"
                      style={{ minWidth: '230px', borderRadius: '12px', zIndex: 1055 }}
                    >
                      <div className="px-2 py-1 mb-1 border-bottom">
                        <div className="fw-bold small text-dark">{currentUser.name}</div>
                        <div className="text-muted small text-truncate" style={{ fontSize: '0.72rem' }}>
                          {currentUser.email}
                        </div>
                        <span
                          className="badge bg-danger-subtle text-danger border border-danger-subtle mt-1 font-monospace"
                          style={{ fontSize: '0.65rem' }}
                        >
                          {currentUser.role}
                        </span>
                      </div>
                      {currentUser.role === 'ROLE_ADMIN' && (
                        <>
                          <NavLink
                            to="/api-docs"
                            className="dropdown-item small py-1.5 rounded-2 d-flex align-items-center gap-2"
                            onClick={() => setUserDropdownOpen(false)}
                          >
                            <i className="bi bi-code-slash text-danger"></i>
                            <span>Developer API Docs</span>
                          </NavLink>
                          <NavLink
                            to="/documents"
                            className="dropdown-item small py-1.5 rounded-2 d-flex align-items-center gap-2"
                            onClick={() => setUserDropdownOpen(false)}
                          >
                            <i className="bi bi-folder2-open text-primary"></i>
                            <span>Document Repository</span>
                          </NavLink>
                          <NavLink
                            to="/audit"
                            className="dropdown-item small py-1.5 rounded-2 d-flex align-items-center gap-2"
                            onClick={() => setUserDropdownOpen(false)}
                          >
                            <i className="bi bi-activity text-warning"></i>
                            <span>Audit & Activity Track</span>
                          </NavLink>
                          <div className="dropdown-divider my-1"></div>
                        </>
                      )}
                      <button
                        className="dropdown-item small py-1.5 rounded-2 text-danger d-flex align-items-center gap-2"
                        onClick={async () => {
                          await api.logout();
                          clearStoredToken();
                          setCurrentUser(null);
                          setUserDropdownOpen(false);
                          navigate('/login');
                        }}
                      >
                        <i className="bi bi-box-arrow-right"></i>
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="d-flex align-items-center gap-1">
                  <NavLink
                    to="/login"
                    className="btn btn-sm text-dark fw-bold px-2 text-decoration-none"
                    style={{ fontSize: '0.84rem' }}
                  >
                    Login
                  </NavLink>

                  <NavLink
                    to="/signup"
                    className="btn kuwy-nav-btn-signup text-decoration-none text-white"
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
            <span className="fw-bold small text-dark d-flex align-items-center gap-1.5">
              <i className="bi bi-file-earmark-pdf-fill text-danger"></i>
              <span>All PDF Tools</span>
            </span>
            <button
              type="button"
              className="btn btn-sm btn-light border rounded-pill px-2.5 py-1 d-inline-flex align-items-center gap-1 fw-semibold text-secondary"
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
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
