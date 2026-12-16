/** Mask identifiers (GSTIN, IEC, tax ids, emails) for logs and low-privilege views. */
export declare function maskIdentifier(value: string, visible?: number): string;
export declare function maskEmail(email: string): string;
/** Deep-redact sensitive keys before anything is logged. */
export declare function redact<T>(value: T): T;
