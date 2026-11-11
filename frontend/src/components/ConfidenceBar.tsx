import React from 'react';

interface ConfidenceBarProps {
  confidence: number;
  showText?: boolean;
}

export const ConfidenceBar: React.FC<ConfidenceBarProps> = ({ confidence, showText = true }) => {
  const rounded = Math.round(confidence * 10) / 10;
  let bgClass = 'bg-success';
  if (rounded < 70) {
    bgClass = 'bg-danger';
  } else if (rounded < 85) {
    bgClass = 'bg-warning';
  }

  return (
    <div className="d-flex align-items-center gap-2" style={{ minWidth: '120px' }}>
      <div className="progress flex-grow-1" style={{ height: '8px' }}>
        <div
          className={`progress-bar ${bgClass}`}
          role="progressbar"
          style={{ width: `${Math.min(100, Math.max(0, rounded))}%` }}
          aria-valuenow={rounded}
          aria-valuemin={0}
          aria-valuemax={100}
        ></div>
      </div>
      {showText && (
        <span className="small fw-semibold" style={{ width: '45px', textAlign: 'right' }}>
          {rounded}%
        </span>
      )}
    </div>
  );
};

