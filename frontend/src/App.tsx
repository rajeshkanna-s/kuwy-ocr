import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { UploadPage } from './pages/UploadPage';
import { DocumentListPage } from './pages/DocumentListPage';
import { DocumentResultPage } from './pages/DocumentResultPage';
import { AuditPage } from './pages/AuditPage';
import { PdfToolsHubPage } from './pages/PdfToolsHubPage';
import { PdfToolWorkspacePage } from './pages/PdfToolWorkspacePage';
import { ApiDocsPage } from './pages/ApiDocsPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <main className="flex-grow-1">
          <Routes>
            <Route path="/" element={<UploadPage />} />
            <Route path="/pdf-tools" element={<PdfToolsHubPage />} />
            <Route path="/pdf-tools/:toolId" element={<PdfToolWorkspacePage />} />
            <Route path="/word_to_pdf" element={<Navigate to="/pdf-tools/word-to-pdf" replace />} />
            <Route path="/word-to-pdf" element={<Navigate to="/pdf-tools/word-to-pdf" replace />} />
            <Route path="/api-docs" element={<ApiDocsPage />} />
            <Route path="/developer-docs" element={<Navigate to="/api-docs" replace />} />
            <Route path="/documents" element={<DocumentListPage />} />
            <Route path="/documents/:id" element={<DocumentResultPage />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <footer className="bg-white border-top py-2 text-center text-muted small mt-auto" style={{ fontSize: '0.78rem' }}>
          <div className="container-fluid px-3">
            &copy; 2026 Kuwy technology • High-Precision OCR & Intelligent Document Processing
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
};

export default App;
