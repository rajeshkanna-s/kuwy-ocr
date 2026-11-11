export interface FormattedDuration {
  /** Short badge label, e.g. "10.18s" or "1m 12.40s" */
  primary: string;
  /** Natural text label, e.g. "10.18 sec" or "1 min 12.40 sec" */
  detailed: string;
  /** Minutes & seconds format, e.g. "0m 10.18s" or "1m 12.40s" */
  minutesAndSeconds: string;
  /** Full descriptive label, e.g. "10.18 seconds (10,178 ms)" */
  fullLabel: string;
  /** Formatted raw milliseconds, e.g. "10,178 ms" */
  rawMs: string;
}

/**
 * Formats duration from milliseconds into human-readable seconds, minutes, and milliseconds.
 */
export const formatDuration = (ms?: number | null): FormattedDuration => {
  if (ms === undefined || ms === null || isNaN(ms) || ms <= 0) {
    return {
      primary: '0.00s',
      detailed: '0.00 sec',
      minutesAndSeconds: '0m 00s',
      fullLabel: '0.00 seconds (0 ms)',
      rawMs: '0 ms',
    };
  }

  const totalSec = ms / 1000;
  const minutes = Math.floor(ms / 60000);
  const remainingSec = ((ms % 60000) / 1000).toFixed(2);

  if (minutes > 0) {
    return {
      primary: `${minutes}m ${remainingSec}s`,
      detailed: `${minutes} min ${remainingSec} sec`,
      minutesAndSeconds: `${minutes}m ${remainingSec}s`,
      fullLabel: `${minutes} min ${remainingSec} sec (${ms.toLocaleString()} ms)`,
      rawMs: `${ms.toLocaleString()} ms`,
    };
  }

  return {
    primary: `${totalSec.toFixed(2)}s`,
    detailed: `${totalSec.toFixed(2)} sec`,
    minutesAndSeconds: `0m ${totalSec.toFixed(2)}s`,
    fullLabel: `${totalSec.toFixed(2)} seconds (${ms.toLocaleString()} ms)`,
    rawMs: `${ms.toLocaleString()} ms`,
  };
};
