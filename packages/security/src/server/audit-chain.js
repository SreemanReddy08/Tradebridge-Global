import { createHash } from 'node:crypto';
/** Deterministic JSON (sorted keys) so the hash is reproducible on verification. */
export function canonicalJson(value) {
    if (value === null || typeof value !== 'object')
        return JSON.stringify(value ?? null);
    if (Array.isArray(value))
        return `[${value.map(canonicalJson).join(',')}]`;
    const entries = Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}
export const GENESIS_HASH = '0'.repeat(64);
/** Each entry commits to the previous entry's hash, making silent edits or deletions detectable. */
export function chainHash(prevHash, payload) {
    return createHash('sha256').update(prevHash).update('|').update(canonicalJson(payload)).digest('hex');
}
export function verifyChain(entries, startPrev = GENESIS_HASH) {
    let prev = startPrev;
    for (const e of entries) {
        const { prevHash, hash, ...payload } = e;
        if (prevHash !== prev || chainHash(prev, payload) !== hash)
            return { valid: false, brokenAt: e.id };
        prev = hash;
    }
    return { valid: true };
}
//# sourceMappingURL=audit-chain.js.map