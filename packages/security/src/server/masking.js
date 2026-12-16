/** Mask identifiers (GSTIN, IEC, tax ids, emails) for logs and low-privilege views. */
export function maskIdentifier(value, visible = 4) {
    if (value.length <= visible)
        return '*'.repeat(value.length);
    return `${'*'.repeat(value.length - visible)}${value.slice(-visible)}`;
}
export function maskEmail(email) {
    const [local = '', domain = ''] = email.split('@');
    return `${local.slice(0, 1)}***@${domain}`;
}
const SENSITIVE_KEYS = /password|token|secret|authorization|cookie|totp|^otp$|^gstin$|^iec$|^pan$|tax_?id/i;
/** Deep-redact sensitive keys before anything is logged. */
export function redact(value) {
    if (Array.isArray(value))
        return value.map(redact);
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SENSITIVE_KEYS.test(k) ? '[REDACTED]' : redact(v)]));
    }
    return value;
}
//# sourceMappingURL=masking.js.map