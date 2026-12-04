import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { UploadPage } from './pages/UploadPage';
import { DocumentListPage } from './pages/DocumentListPage';
import { DocumentResultPage } from './pages/DocumentResultPage';
import { AuditPage } from './pages/AuditPage';
import { PdfToolsHubPage } from './pages/PdfToolsHubPage';
import { PdfToolWorkspacePage } from './pages/PdfToolWorkspacePage';
import { ApiDocsPage } from './pages/ApiDocsPage';
import { LoginPage } from './pages/LoginPage';
import { SignUpPage } from './pages/SignUpPage';
import { MyDocumentsPage } from './pages/MyDocumentsPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { KuwyToolsPortal } from './tools/KuwyToolsPortal';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <main className="flex-grow-1">
          <Routes>
            {/* Public Authentication Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignUpPage />} />

            {/* Developer & Document OCR API Documentation (All authenticated users) */}
            <Route
              path="/api-docs"
              element={
                <ProtectedRoute>
                  <ApiDocsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/developer-docs" element={<Navigate to="/api-docs" replace />} />

            {/* Legacy & Short URL Redirects */}
            <Route path="/word_to_pdf" element={<Navigate to="/pdf-tools/word-to-pdf" replace />} />
            <Route path="/word-to-pdf" element={<Navigate to="/pdf-tools/word-to-pdf" replace />} />
            <Route path="/dev-toolkit" element={<Navigate to="/tools/dev-toolkit" replace />} />
            <Route path="/business-tax" element={<Navigate to="/tools/business-tax" replace />} />
            <Route path="/loans-emi" element={<Navigate to="/tools/loans-emi" replace />} />
            <Route path="/investments" element={<Navigate to="/tools/investments" replace />} />
            <Route path="/utilities" element={<Navigate to="/tools/utilities" replace />} />

            {/* Public Portal Homepage */}
            <Route path="/" element={<HomePage />} />

            {/* Document OCR Workspace */}
            <Route
              path="/ocr"
              element={
                <ProtectedRoute>
                  <UploadPage />
                </ProtectedRoute>
              }
            />
            <Route path="/upload" element={<Navigate to="/ocr" replace />} />
            <Route
              path="/tools"
              element={
                <ProtectedRoute>
                  <KuwyToolsPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tools/:section"
              element={
                <ProtectedRoute>
                  <KuwyToolsPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tools/:section/:toolId"
              element={
                <ProtectedRoute>
                  <KuwyToolsPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pdf-tools"
              element={
                <ProtectedRoute>
                  <PdfToolsHubPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/pdf-tools/:toolId"
              element={
                <ProtectedRoute>
                  <PdfToolWorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/documents"
              element={
                <ProtectedRoute requireAdmin>
                  <DocumentListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-documents"
              element={
                <ProtectedRoute>
                  <MyDocumentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/documents/:id"
              element={
                <ProtectedRoute>
                  <DocumentResultPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/audit"
              element={
                <ProtectedRoute requireAdmin>
                  <AuditPage />
                </ProtectedRoute>
              }
            />

            {/* Unknown URL Catch-All -> Display Dedicated 404 Error Page */}
            <Route path="*" element={<NotFoundPage />} />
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
