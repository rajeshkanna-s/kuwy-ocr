import React from 'react';
import { NavLink } from 'react-router-dom';

export const Navbar: React.FC = () => {
  return (
    <nav className="navbar navbar-expand-lg navbar-enterprise sticky-top">
      <div className="container-fluid px-lg-5 px-3">
        {/* Brand */}
        <NavLink className="navbar-brand d-flex align-items-center gap-2 text-decoration-none py-1" to="/">
          <div className="brand-badge">
            <i className="bi bi-cpu-fill fs-5"></i>
          </div>
          <div className="d-flex flex-column leading-none">
            <span className="fw-bold fs-5 text-white tracking-tight">
              Kuwy<span className="text-primary-500" style={{ color: '#60a5fa' }}>OCR</span>
            </span>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600 }}>
              Document AI Engine
            </span>
          </div>
        </NavLink>

        {/* Mobile Toggle */}
        <button
          className="navbar-toggler border-0 text-white"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarContent"
          aria-controls="navbarContent"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <i className="bi bi-list fs-3"></i>
        </button>

        {/* Navigation Links */}
        <div className="collapse navbar-collapse" id="navbarContent">
          <ul className="navbar-nav mx-auto mb-2 mb-lg-0 gap-1">
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link nav-link-pill ${isActive ? 'active' : ''}`} to="/">
                <i className="bi bi-cloud-arrow-up me-1.5"></i> Upload & Process
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link nav-link-pill ${isActive ? 'active' : ''}`} to="/documents">
                <i className="bi bi-stack me-1.5"></i> Document Repository
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link nav-link-pill ${isActive ? 'active' : ''}`} to="/audit">
                <i className="bi bi-activity me-1.5"></i> Audit & Extraction Telemetry
              </NavLink>
            </li>
          </ul>

          {/* Right Status / Links */}
          <div className="d-flex align-items-center gap-3 mt-3 mt-lg-0">
            {/* Live API Health indicator */}
            <div className="d-flex align-items-center gap-2 px-3 py-1.5 rounded-pill" style={{ background: 'rgba(255, 255, 255, 0.06)', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <span className="live-dot"></span>
              <span style={{ fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 500 }}>
                Backend API :8085
              </span>
            </div>

            <a
              href="http://localhost:8085/swagger-ui.html"
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm d-flex align-items-center gap-1.5 text-white"
              style={{
                background: 'linear-gradient(135deg, #3b82f6 0%, #4f46e5 100%)',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.82rem',
                padding: '6px 12px'
              }}
            >
              <i className="bi bi-terminal-fill"></i>
              <span>API Docs</span>
            </a>
          </div>
        </div>
      </div>
    </nav>
  );
};
