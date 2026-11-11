import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { UploadPage } from './pages/UploadPage';
import { DocumentListPage } from './pages/DocumentListPage';
import { DocumentResultPage } from './pages/DocumentResultPage';
import { AuditPage } from './pages/AuditPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <main className="flex-grow-1">
          <Routes>
            <Route path="/" element={<UploadPage />} />
            <Route path="/documents" element={<DocumentListPage />} />
            <Route path="/documents/:id" element={<DocumentResultPage />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <footer className="bg-white border-top py-3 text-center text-muted small mt-auto">
          <div className="container">
            Kuwy OCR Document Processing Platform &copy; 2026. High-Accuracy OCR & Extraction Engine.
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
};

export default App;
