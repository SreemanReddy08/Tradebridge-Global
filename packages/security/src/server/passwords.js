import { hash, verify } from '@node-rs/argon2';
// OWASP-recommended Argon2id parameters (m=19 MiB, t=2, p=1) as a floor.
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1, outputLen: 32 };
export function hashPassword(plain) {
    return hash(plain, OPTIONS);
}
export async function verifyPassword(stored, plain) {
    try {
        return await verify(stored, plain);
    }
    catch {
        return false;
    }
}
/** A precomputed hash used to keep login timing uniform when a user does not exist. */
let dummy;
export function dummyPasswordHash() {
    dummy ??= hashPassword('tradebridge-timing-equaliser');
    return dummy;
}
//# sourceMappingURL=passwords.js.map