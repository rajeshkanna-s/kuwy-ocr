# Kuwy OCR — Intelligent Document Processing Platform

Kuwy OCR is an asynchronous, high-accuracy document text extraction and OCR platform designed for financial documents, invoices, receipts, and multi-format files (.jpg, .jpeg, .png, .pdf, .txt, .doc, .docx).

---

## Technology Stack

### Backend
- **Java 21**
- **Spring Boot 3.3.5**
- **Maven**
- **Spring Web & Spring MVC**
- **Spring JDBC with `JdbcTemplate`** (Lightweight, efficient SQL execution)
- **MySQL 8** (Database `kuwy_ocr_db`)
- **Flyway** (Automated database migrations)
- **Spring Validation & Spring Async** (Non-blocking background OCR thread pool)
- **OpenAPI 3 / Swagger UI** (`http://localhost:8085/swagger-ui.html`)
- **Apache Tika** (MIME type verification & security validation)
- **Apache PDFBox 3.0** (High-fidelity PDF processing & 300 DPI image rendering)
- **Apache POI 5.3** (Structured paragraph and table extraction for `.doc` and `.docx`)
- **Tess4J 5.13 / Tesseract OCR** (Image OCR, word bounding boxes, and confidence metrics)

### Frontend
- **React 19** with **TypeScript**
- **Vite**
- **Bootstrap 5 & Bootstrap Icons**
- **Axios** (Configured with `X-Client-Source: FRONTEND` header tracking)
- **React Router 7**

---

## Supported Documents & Processing Pipeline

| File Type | Processing Behavior |
| --- | --- |
| **JPG, JPEG, PNG** | Image preprocessing (Otsu binarization, grayscale, contrast enhancement) followed by Tesseract OCR with word bounding boxes and confidence scoring. |
| **Text-Based PDF** | Extracts selectable text directly page-by-page via Apache PDFBox at 100% confidence. |
| **Scanned PDF** | Automatically detects scanned or image-based pages, renders at 300 DPI, and routes each page through Tesseract OCR. |
| **TXT** | Direct character stream decoding with multi-page segment support at 100% confidence. |
| **DOC / DOCX** | Structured extraction of paragraphs, lists, and tables via Apache POI. |

---

## Supported Document Types & Standardized Schema

The API and Frontend accept explicit document classifications with uniform standardized field extraction:

1. **Aadhar Card** (`AADHAR_CARD`)
2. **PAN Card** (`PAN_CARD`)
3. **RC Copy** (`RC_COPY`)
4. **Voter ID** (`VOTER_ID`)
5. **Passport** (`PASSPORT`)
6. **Licence Copy** (`LICENCE_COPY`)
7. **Invoice Bill** (`INVOICE_BILL`)
8. **DO Copy** (`DO_COPY`)
9. **Others** (`OTHERS`)

### Standardized Uniform Key Names
Regardless of document type, all extracted entities are normalized into identical, consistent keys:
```json
{
  "id": "1234 5678 9012",
  "name": "Rajesh Kannas",
  "firstName": "Rajesh",
  "lastName": "Kannas",
  "fatherName": "Kannas Muthu",
  "dob": "15/05/1990",
  "gender": "MALE",
  "address": "No 42 Gandhi Road, Anna Nagar West, Chennai - 600040",
  "issueDate": null,
  "expiryDate": null,
  "documentType": "AADHAR_CARD",
  "extraFields": {
    "chassisNumber": "MAT612059M1A12345",
    "engineNumber": "K12MN8891024",
    "vehicleModel": "Maruti Swift VXI",
    "totalAmount": "5000.00",
    "dealerName": "Popular Motors Pvt Ltd"
  }
}
```

---

## Database Schema (`kuwy_ocr_db`)

The application automatically creates and manages the database schema using Flyway migrations:

1. **`documents`**: Tracks document metadata, original file name, MIME type, status, language, error messages, extraction counts, and API vs. Frontend interaction counters.
2. **`ocr_results`**: Stores the full text, raw structured JSON, page count, average confidence, review flags, and processing duration in milliseconds.
3. **`ocr_pages`**: Stores page-level text, confidence metrics, and individual word bounding boxes (`x`, `y`, `width`, `height`, `confidence`).
4. **`extraction_audit`**: Tracks every extraction attempt, status, client IP address, User-Agent, and source channel (`API` vs. `FRONTEND`).

> **Privacy & Storage Policy**: Physical document files are safely processed in temporary storage and cleaned up after extraction, with all extracted text, metadata, bounding blocks, and metrics permanently preserved in MySQL.

---

## Quick Start (Local Setup)

### 1. Prerequisites
- **Java 21 JDK**
- **Maven 3.9+**
- **Node.js 20+ & npm**
- **MySQL 8.0** running on `localhost:3306` (Credentials: user `root`, password `root`)

### 2. Database Setup
```sql
CREATE DATABASE IF NOT EXISTS kuwy_ocr_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3. Start Backend
```bash
cd backend
mvn spring-boot:run
```
The backend starts on **`http://localhost:8085`**.
- OpenAPI / Swagger UI: [http://localhost:8085/swagger-ui.html](http://localhost:8085/swagger-ui.html)
- API Docs JSON: [http://localhost:8085/v3/api-docs](http://localhost:8085/v3/api-docs)

### 4. Start Frontend
```bash
cd frontend
npm install
npm run dev
```
The frontend is accessible at **`http://localhost:5174`** (or `5173`).

---

## Docker Compose Setup

Run the complete stack (MySQL 8, Backend, Frontend) with a single command:

```bash
docker-compose up --build
```

- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:8080`
- **MySQL**: Port `3306`

---

## REST API Reference

### 1. Upload Document
```http
POST /api/documents
Content-Type: multipart/form-data
Headers: X-Client-Source: API (or FRONTEND)

file: <binary_file>
documentType: AADHAR_CARD | PAN_CARD | RC_COPY | VOTER_ID | PASSPORT | LICENCE_COPY | INVOICE_BILL | DO_COPY | OTHERS
language: eng (optional, default: eng)
```
**Response (201 Created):**
```json
{
  "id": 1,
  "fileName": "invoice.pdf",
  "fileType": "application/pdf",
  "documentType": "INVOICE_BILL",
  "fileSize": 45120,
  "status": "QUEUED",
  "message": "Document uploaded and queued for processing",
  "createdAt": "2026-11-11T12:00:00Z"
}
```

### 2. List All Documents
```http
GET /api/documents
```

### 3. Check Processing Status
```http
GET /api/documents/{id}/status
```
**Response:**
```json
{
  "id": 1,
  "fileName": "invoice.pdf",
  "status": "COMPLETED",
  "progress": 100,
  "errorMessage": null,
  "extractionCount": 1,
  "updatedAt": "2026-11-11T12:00:05Z"
}
```

### 4. Get Structured OCR Result
```http
GET /api/documents/{id}/result
```
**Response:**
```json
{
  "documentId": 1,
  "fileName": "invoice.pdf",
  "fileType": "application/pdf",
  "documentType": "INVOICE_BILL",
  "status": "COMPLETED",
  "language": "eng",
  "totalPages": 1,
  "fullText": "Invoice #1001...",
  "pages": [
    {
      "pageNumber": 1,
      "text": "Invoice #1001...",
      "confidence": 94.5,
      "blocks": [
        {
          "text": "Invoice",
          "x": 120,
          "y": 80,
          "width": 150,
          "height": 30,
          "confidence": 96.2
        }
      ]
    }
  ],
  "extractedFields": {
    "id": "KW-2026-8891",
    "name": "Rajesh Kannas",
    "firstName": "Rajesh",
    "lastName": "Kannas",
    "fatherName": null,
    "dob": "2026-11-11",
    "gender": null,
    "address": null,
    "issueDate": "2026-11-11",
    "expiryDate": null,
    "documentType": "INVOICE_BILL",
    "extraFields": {
      "totalAmount": "5000.00",
      "vendorName": "KUWY FINANCIAL SERVICES LTD"
    }
  },
  "averageConfidence": 94.5,
  "requiresReview": false,
  "warnings": [],
  "processingTimeMs": 2450,
  "createdAt": "2026-11-11T12:00:05Z"
}
```

### 5. Get Plain Extracted Text
```http
GET /api/documents/{id}/text
```

### 6. Download OCR Result
```http
GET /api/documents/{id}/result/download?format=txt
GET /api/documents/{id}/result/download?format=json
```

### 7. Reprocess / Retry Document
```http
POST /api/documents/{id}/retry
```

### 8. Delete Document
```http
DELETE /api/documents/{id}
```

### 9. System Audit & Usage
```http
GET /api/audit
GET /api/audit/document/{documentId}
```
Tracks all extraction attempts, API vs. Frontend accesses, and execution logs.

---

## High-Accuracy OCR Pipeline Highlights

1. **Resolution & DPI Scaling**: Input images under 1500px min-dimension are bicubic-upscaled; PDFs are rendered at 300 DPI.
2. **Contrast & Adaptive Binarization**: Grayscale normalization and Otsu's thresholding optimize character edge detection.
3. **Bounding Box Coordinate Preservation**: Every recognized word carries bounding coordinates (`x`, `y`, `width`, `height`) and confidence level.
4. **Suspicious Character / Low Confidence Flagging**: Detects OCR confusion near numerical totals (e.g. `$1O0.00`) and highlights words below the threshold (default: 70%) for user verification.

