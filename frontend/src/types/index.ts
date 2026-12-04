export type DocumentStatus = 'UPLOADED' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export type DocumentType =
  | 'AUTO'
  | 'AADHAR_CARD'
  | 'PAN_CARD'
  | 'RC_COPY'
  | 'VOTER_ID'
  | 'PASSPORT'
  | 'LICENCE_COPY'
  | 'INVOICE_BILL'
  | 'DO_COPY'
  | 'OTHERS';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  AUTO: 'Auto-Detect',
  AADHAR_CARD: 'Aadhar Card',
  PAN_CARD: 'PAN Card',
  RC_COPY: 'RC Copy',
  VOTER_ID: 'Voter ID',
  PASSPORT: 'Passport',
  LICENCE_COPY: 'Licence Copy',
  INVOICE_BILL: 'Invoice Bill',
  DO_COPY: 'DO Copy',
  OTHERS: 'Others'
};

export interface KycPacketDocumentSummary {
  documentId: number;
  fileName: string;
  documentType: string;
  primaryId: string | null;
  holderName: string | null;
  dob: string | null;
  checksumValid: boolean;
}

export interface KycFieldComparisonRow {
  fieldName: string;
  status: 'MATCH' | 'PARTIAL_MATCH' | 'MISMATCH' | 'SINGLE_SOURCE';
  similarityPercent: number;
  valuesByDocument: Record<string, string>;
  note: string;
}

export interface KycPacketCheckResponse {
  overallStatus: 'APPROVED' | 'REVIEW_REQUIRED' | 'MISMATCH_DETECTED';
  matchScorePercent: number;
  totalDocumentsChecked: number;
  documents: KycPacketDocumentSummary[];
  fieldComparisons: KycFieldComparisonRow[];
  discrepancies: string[];
  passedChecks: string[];
}

export interface ExtractedFields {
  id: string | null;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  fatherName: string | null;
  dob: string | null;
  gender: string | null;
  address: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  documentType: DocumentType;
  extraFields: Record<string, any>;
}

export interface DocumentItem {
  id: number;
  uniqueId?: string | null;
  originalFileName: string;
  fileType: string;
  documentType: DocumentType;
  fileSize: number;
  status: DocumentStatus;
  language: string;
  errorMessage: string | null;
  extractionCount: number;
  apiAccessCount: number;
  frontendAccessCount: number;
  processingTimeMs?: number | null;
  processingDuration?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentUploadResponse {
  success: boolean;
  id: number;
  documentId: number;
  uniqueId?: string | null;
  fileName: string;
  fileType: string;
  documentType: DocumentType;
  language: string;
  status: DocumentStatus;
  totalPages: number;
  confidence: number;
  requiresReview: boolean;
  warnings: string[];
  processingTimeMs: number;
  processingDuration: string;
  extractedFields?: ExtractedFields | null;
  extractedText: string;
  createdAt: string;
}

export interface DocumentStatusResponse {
  id: number;
  fileName: string;
  status: DocumentStatus;
  progress: number;
  errorMessage: string | null;
  extractionCount: number;
  updatedAt: string;
}

export interface TextBlock {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

export interface OcrPage {
  pageNumber: number;
  text: string;
  confidence: number;
  blocks: TextBlock[];
}

export interface OcrResult {
  documentId: number;
  fileName: string;
  fileType: string;
  documentType: DocumentType;
  status: string;
  language: string;
  totalPages: number;
  fullText: string;
  pages: OcrPage[];
  extractedFields?: ExtractedFields;
  averageConfidence: number;
  requiresReview: boolean;
  warnings: string[];
  processingTimeMs: number;
  processingDuration?: string;
  processingDurationDetailed?: string;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  documentId: number | null;
  action: string;
  source: string;
  status: string;
  ipAddress: string;
  userAgent: string;
  details: string;
  createdAt: string;
}

// ============================================================================
// PDF Utility Hub Types (iLovePDF Style Architecture)
// ============================================================================

export type PdfToolCategory =
  | 'Organize'
  | 'Optimize'
  | 'Convert'
  | 'Convert to PDF'
  | 'Convert from PDF'
  | 'Edit'
  | 'Security'
  | 'Intelligence';

export interface PdfToolItem {
  id: string;
  title: string;
  category: PdfToolCategory;
  description: string;
  icon: string;
  color: string;
  badge?: string;
  endpoint: string;
  multiple: boolean;
  acceptedFormats: string;
}

export interface PdfJobResponse {
  jobId: string;
  toolName: string;
  toolDisplayName: string;
  category: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  progress: number;
  inputFileCount: number;
  inputFileSize?: number;
  inputFileFormattedSize?: string;
  outputFileName: string | null;
  outputFileSize: number;
  outputFileFormattedSize: string;
  downloadUrl: string | null;
  processingTimeMs: number;
  processingDuration: string;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}

// ============================================================================
// Authentication & User Types
// ============================================================================

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  mobile?: string | null;
  role: string;
  isActive: boolean;
  emailVerified?: boolean;
  devOtpPreview?: string | null;
  createdAt?: string;
}

export interface AdminUserItem {
  id: number;
  name: string;
  email: string;
  mobile?: string | null;
  role: string;
  isActive: boolean;
  emailVerified: boolean;
  activeSessions: number;
  devOtpHint?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKeyItem {
  id: number;
  keyName: string;
  keyPrefix: string;
  ownerEmail: string;
  scopes: string;
  webhookUrl?: string | null;
  webhookSecret?: string | null;
  isActive: boolean;
  usageCount: number;
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  rawApiKey?: string;
}

export interface AdminMetricsResponse {
  totalDocuments: number;
  completedDocuments: number;
  failedDocuments: number;
  ocrSuccessRatePercent: number;
  avgOcrLatencyMs: number;
  avgOcrConfidence: number;
  lowConfidenceDocsCount: number;
  totalPdfJobs: number;
  completedPdfJobs: number;
  topPdfTools: Array<{ toolName: string; count: number }>;
  storageFootprintBytes: number;
  storageFootprintFormatted: string;
  activeUsersCount: number;
  totalUsersCount: number;
  smtpEnabled: boolean;
  recentOutboxLogs: Array<{
    timestamp: string;
    recipient: string;
    subject: string;
    otpOrCode: string;
    deliveryMode: string;
  }>;
}

export interface PdfThumbnailPage {
  pageNumber: number;
  width: number;
  height: number;
  rotation: number;
  thumbnailDataUrl: string;
}

export interface PdfThumbnailsResponse {
  pageCount: number;
  renderedCount: number;
  pages: PdfThumbnailPage[];
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserProfile;
}

export interface SignUpRequest {
  name: string;
  email: string;
  mobile?: string;
  password: string;
  confirmPassword: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}


