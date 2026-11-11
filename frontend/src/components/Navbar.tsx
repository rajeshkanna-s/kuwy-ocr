import React from 'react';
import { NavLink } from 'react-router-dom';

export const Navbar: React.FC = () => {
  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark sticky-top shadow-sm">
      <div className="container-fluid px-4">
        <NavLink className="navbar-brand d-flex align-items-center gap-2" to="/">
          <i className="bi bi-file-earmark-text text-primary fs-3"></i>
          <span className="fw-bold fs-4 text-white">Kuwy<span className="text-primary">OCR</span></span>
        </NavLink>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarContent"
          aria-controls="navbarContent"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className="collapse navbar-collapse" id="navbarContent">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active fw-semibold' : ''}`} to="/">
                <i className="bi bi-cloud-arrow-up me-1"></i> Upload
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active fw-semibold' : ''}`} to="/documents">
                <i className="bi bi-folder2-open me-1"></i> Documents
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink className={({ isActive }) => `nav-link ${isActive ? 'active fw-semibold' : ''}`} to="/audit">
                <i className="bi bi-speedometer2 me-1"></i> Audit & Stats
              </NavLink>
            </li>
          </ul>
          <div className="d-flex align-items-center gap-3">
            <a
              href="http://localhost:8085/swagger-ui.html"
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline-info btn-sm d-flex align-items-center gap-1"
            >
              <i className="bi bi-code-slash"></i> Swagger API Docs
            </a>
            <span className="badge bg-secondary text-light">v1.0.0</span>
          </div>
        </div>
      </div>
    </nav>
  );
};
