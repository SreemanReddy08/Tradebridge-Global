import { describe, expect, it } from 'vitest';
import { registerSchema, passwordSchema, inviteMemberSchema } from './index.js';

const valid = {
  fullName: 'Asha Rao',
  email: 'Asha@Example.COM ',
  password: 'a-long-secure-passphrase',
  organization: { legalName: 'Rao Textiles Pvt Ltd', countryCode: 'IN', capabilities: ['SELLER'], businessTypes: ['MANUFACTURER'] },
  acceptTerms: true,
};

describe('registerSchema', () => {
  it('accepts and normalises a valid registration', () => {
    const r = registerSchema.parse(valid);
    expect(r.email).toBe('asha@example.com');
  });
  it('rejects unknown fields (mass-assignment protection)', () => {
    expect(registerSchema.safeParse({ ...valid, isAdmin: true }).success).toBe(false);
  });
  it('requires a capability and accepted terms', () => {
    expect(registerSchema.safeParse({ ...valid, organization: { ...valid.organization, capabilities: [] } }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false);
  });
  it('rejects bad country codes', () => {
    expect(registerSchema.safeParse({ ...valid, organization: { ...valid.organization, countryCode: 'India' } }).success).toBe(false);
  });
});

describe('passwordSchema', () => {
  it('enforces length', () => {
    expect(passwordSchema.safeParse('short').success).toBe(false);
    expect(passwordSchema.safeParse('aaaaaaaaaaaaaa').success).toBe(false);
  });
});

describe('inviteMemberSchema', () => {
  it('normalises email', () => expect(inviteMemberSchema.parse({ email: ' X@Y.io', roleKey: 'member' }).email).toBe('x@y.io'));
});
