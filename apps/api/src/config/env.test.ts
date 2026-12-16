import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const base = { JWT_ACCESS_SECRET: 'x'.repeat(40), MFA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64') };

describe('loadEnv', () => {
  it('refuses to boot with weak or missing secrets', () => {
    expect(() => loadEnv({ DATABASE_URL: 'postgresql://a@b/c', JWT_ACCESS_SECRET: 'short', MFA_ENCRYPTION_KEY: 'bad' })).toThrow(/JWT_ACCESS_SECRET/);
  });
  it('requires secure cookies in production', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production', DATABASE_URL: 'postgresql://a@b/c' })).toThrow(/COOKIE_SECURE/);
  });
  it('builds a TLS DATABASE_URL from the RDS-managed secret', () => {
    const env = loadEnv({ ...base, DATABASE_HOST: 'proxy.example', DATABASE_SECRET: JSON.stringify({ username: 'u', password: 'p@ss/w' }) });
    expect(env.DATABASE_URL).toBe('postgresql://u:p%40ss%2Fw@proxy.example:5432/tradebridge?sslmode=require');
  });
});
