export interface AuditPayload {
    id: string;
    occurredAt: string;
    actorUserId: string | null;
    organizationId: string | null;
    action: string;
    targetType: string | null;
    targetId: string | null;
    metadata: unknown;
}
/** Deterministic JSON (sorted keys) so the hash is reproducible on verification. */
export declare function canonicalJson(value: unknown): string;
export declare const GENESIS_HASH: string;
/** Each entry commits to the previous entry's hash, making silent edits or deletions detectable. */
export declare function chainHash(prevHash: string, payload: AuditPayload): string;
export interface ChainedEntry extends AuditPayload {
    prevHash: string;
    hash: string;
}
export declare function verifyChain(entries: readonly ChainedEntry[], startPrev?: string): {
    valid: boolean;
    brokenAt?: string;
};
