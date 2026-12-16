/** Mask identifiers (GSTIN, IEC, tax ids, emails) for logs and low-privilege views. */
export function maskIdentifier(value: string, visible = 4): string {
  if (value.length <= visible) return '*'.repeat(value.length);
  return `${'*'.repeat(value.length - visible)}${value.slice(-visible)}`;
}

export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  return `${local.slice(0, 1)}***@${domain}`;
}

const SENSITIVE_KEYS = /password|token|secret|authorization|cookie|totp|^otp$|^gstin$|^iec$|^pan$|tax_?id/i;

/** Deep-redact sensitive keys before anything is logged. */
export function redact<T>(value: T): T {
  if (Array.isArray(value)) return value.map(redact) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SENSITIVE_KEYS.test(k) ? '[REDACTED]' : redact(v)]),
    ) as T;
  }
  return value;
}
