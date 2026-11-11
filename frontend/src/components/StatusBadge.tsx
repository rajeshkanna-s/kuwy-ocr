import React from 'react';
import type { DocumentStatus } from '../types';

interface StatusBadgeProps {
  status: DocumentStatus | string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'UPLOADED':
      return (
        <span className="badge bg-secondary d-inline-flex align-items-center gap-1">
          <i className="bi bi-cloud-check"></i> Uploaded
        </span>
      );
    case 'QUEUED':
      return (
        <span className="badge bg-info text-dark d-inline-flex align-items-center gap-1 badge-pulse">
          <i className="bi bi-clock-history"></i> Queued
        </span>
      );
    case 'PROCESSING':
      return (
        <span className="badge bg-warning text-dark d-inline-flex align-items-center gap-1 badge-pulse">
          <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
          Processing...
        </span>
      );
    case 'COMPLETED':
      return (
        <span className="badge bg-success d-inline-flex align-items-center gap-1">
          <i className="bi bi-check-circle-fill"></i> Completed
        </span>
      );
    case 'FAILED':
      return (
        <span className="badge bg-danger d-inline-flex align-items-center gap-1">
          <i className="bi bi-exclamation-triangle-fill"></i> Failed
        </span>
      );
    default:
      return <span className="badge bg-light text-dark">{status}</span>;
  }
};
