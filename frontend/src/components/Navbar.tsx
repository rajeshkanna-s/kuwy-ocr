import React from 'react';
import { NavLink } from 'react-router-dom';
import { SWAGGER_URL } from '../services/api';

export const Navbar: React.FC = () => {
  return (
    <nav className="navbar navbar-expand-lg navbar-enterprise sticky-top py-2">
      <div className="container-fluid px-lg-4 px-3">
        <NavLink className="navbar-brand d-flex align-items-center gap-2 text-decoration-none py-0" to="/">
          <img
            src="/favicon.svg?v=2"
            alt="OCR"
            width={30}
            height={30}
            style={{ borderRadius: '7px', boxShadow: '0 2px 8px rgba(37,99,235,0.4)' }}
          />
          <span className="fw-bold text-white" style={{ fontSize: '1.12rem', letterSpacing: '-0.02em' }}>
            Kuwy<span style={{ color: '#60a5fa' }}>OCR</span>
          </span>
        </NavLink>

        <button
          className="navbar-toggler border-0 text-white py-1"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarContent"
        >
          <i className="bi bi-list fs-4"></i>
        </button>

        <div className="collapse navbar-collapse" id="navbarContent">
          <ul className="navbar-nav ms-3 me-auto mb-2 mb-lg-0 gap-1 align-items-center">
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link nav-link-pill ${isActive ? 'active' : ''}`} to="/" end>
                <i className="bi bi-file-earmark-person"></i>
                <span>Document OCR</span>
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink
                className={({ isActive }) => `nav-link nav-link-pill ${isActive ? 'active' : ''}`}
                to="/pdf-tools"
              >
                <i className="bi bi-file-pdf text-danger"></i>
                <span>PDF Utility Hub</span>
                <span
                  className="badge bg-danger text-white rounded-pill ms-1"
                  style={{ fontSize: '0.65rem', padding: '2px 6px' }}
                >
                  13 Tools
                </span>
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link nav-link-pill ${isActive ? 'active' : ''}`} to="/documents">
                <i className="bi bi-table"></i>
                <span>Repository</span>
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link nav-link-pill ${isActive ? 'active' : ''}`} to="/audit">
                <i className="bi bi-activity"></i>
                <span>Telemetry & Audit</span>
              </NavLink>
            </li>
          </ul>

          <div className="d-flex align-items-center gap-2">
            <a
              href={SWAGGER_URL}
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm d-inline-flex align-items-center gap-2 text-white text-decoration-none"
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                borderRadius: '7px',
                fontWeight: 600,
                fontSize: '0.78rem',
                padding: '5px 12px',
              }}
            >
              <i className="bi bi-code-slash"></i>
              <span>API Reference</span>
            </a>
          </div>
        </div>
      </div>
    </nav>
  );
};
