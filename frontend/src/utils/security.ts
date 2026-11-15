/**
 * Shared frontend security utilities: open-redirect guards, CSV formula neutralization (CWE-1236),
 * prototype pollution key guards, and HTML attribute escaping.
 */

const FORMULA_PREFIXES = new Set(['=', '+', '-', '@', '\t', '\r']);
const SAFE_NEGATIVE_NUMBER = /^-\d+(\.\d+)?$/;
const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const KUWY_IN_EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@kuwy\.in$/i;

/**
 * Validates that an email address belongs strictly to the official @kuwy.in domain (not .com or other domains).
 */
export function isValidKuwyInEmail(email: string | null | undefined): boolean {
  if (!email || typeof email !== 'string') return false;
  return KUWY_IN_EMAIL_REGEX.test(email.trim());
}

export const KUWY_IN_EMAIL_ERROR =
  'Only official @kuwy.in email addresses are allowed (e.g., name@kuwy.in).';

/**
 * Validates post-login / internal redirect paths so external or protocol-relative URLs
 * (e.g. "//evil.com", "https://evil.com", "javascript:alert(1)") cannot cause an open redirect.
 */
export function sanitizeRedirectPath(raw: string | null | undefined, fallback = '/pdf-tools'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\') || trimmed.includes('\\')) {
    return fallback;
  }
  try {
    const resolved = new URL(trimmed, 'http://local.invalid');
    if (resolved.origin !== 'http://local.invalid') {
      return fallback;
    }
    return resolved.pathname + resolved.search + resolved.hash;
  } catch {
    return fallback;
  }
}

/**
 * Escapes a CSV cell and neutralizes spreadsheet formula injection (CWE-1236).
 */
export function formatCsvCell(rawValue: unknown, delimiter = ','): string {
  let str = rawValue === null || rawValue === undefined ? '' : String(rawValue);
  const leadingTrimmed = str.replace(/^ +/, '');
  if (leadingTrimmed.length > 0 && FORMULA_PREFIXES.has(leadingTrimmed[0]) && !SAFE_NEGATIVE_NUMBER.test(str.trim())) {
    str = `'${str}`;
  }
  if (str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r') || str.startsWith(' ') || str.endsWith(' ')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Returns true if a dynamic object key is dangerous for prototype pollution.
 */
export function isUnsafeObjectKey(key: string): boolean {
  return UNSAFE_OBJECT_KEYS.has(key);
}

/**
 * Escapes HTML attribute characters (&, ", ', <, >).
 */
export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
