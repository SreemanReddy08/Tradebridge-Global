import { describe, expect, it } from 'vitest';
import { ORG_PERMISSIONS, ORG_ROLE_PERMISSIONS, PLATFORM_ROLE_PERMISSIONS, hasAll } from './permissions.js';
import { chainHash, verifyChain, GENESIS_HASH, type ChainedEntry } from './server/audit-chain.js';
import { hashPassword, verifyPassword } from './server/passwords.js';
import { maskIdentifier, redact } from './server/masking.js';

describe('permission catalog', () => {
  it('owner holds every org permission', () => {
    expect(new Set(ORG_ROLE_PERMISSIONS.owner)).toEqual(new Set(ORG_PERMISSIONS));
  });
  it('viewer cannot write or manage members', () => {
    const v = new Set<string>(ORG_ROLE_PERMISSIONS.viewer);
    expect(hasAll(v, ['members.invite'])).toBe(false);
    expect(hasAll(v, ['catalog.write'])).toBe(false);
    expect(hasAll(v, ['org.read'])).toBe(true);
  });
  it('only super_admin manages administrators', () => {
    for (const [role, perms] of Object.entries(PLATFORM_ROLE_PERMISSIONS)) {
      expect(perms.includes('platform.admins.manage')).toBe(role === 'super_admin');
    }
  });
});

describe('audit chain', () => {
  const base = (id: string) => ({
    id, occurredAt: '2026-01-01T00:00:00.000Z', actorUserId: 'u', organizationId: null,
    action: 'test', targetType: null, targetId: null, metadata: { b: 1, a: [1, 2] },
  });
  const build = (): ChainedEntry[] => {
    let prev = GENESIS_HASH;
    return ['1', '2', '3'].map((id) => {
      const p = base(id);
      const hash = chainHash(prev, p);
      const e = { ...p, prevHash: prev, hash };
      prev = hash;
      return e;
    });
  };
  it('verifies an untouched chain', () => expect(verifyChain(build()).valid).toBe(true));
  it('detects a modified entry', () => {
    const c = build();
    c[1] = { ...c[1]!, action: 'tampered' };
    expect(verifyChain(c)).toEqual({ valid: false, brokenAt: '2' });
  });
  it('detects a deleted entry', () => {
    const c = build();
    c.splice(1, 1);
    expect(verifyChain(c).valid).toBe(false);
  });
});

describe('passwords and masking', () => {
  it('hashes with argon2id and verifies', async () => {
    const h = await hashPassword('correct horse battery staple');
    expect(h.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(h, 'correct horse battery staple')).toBe(true);
    expect(await verifyPassword(h, 'wrong')).toBe(false);
  });
  it('masks and redacts', () => {
    expect(maskIdentifier('27AAPFU0939F1ZV')).toBe('***********F1ZV');
    expect(redact({ email: 'a@b.c', password: 'x', nested: { refreshToken: 'y' } })).toEqual({
      email: 'a@b.c', password: '[REDACTED]', nested: { refreshToken: '[REDACTED]' },
    });
  });
});
