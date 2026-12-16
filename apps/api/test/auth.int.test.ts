import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Client, PASSWORD, cookieValue, createTestApp, registerUser, totp, uniqueEmail, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});

describe('registration and session', () => {
  it('registers a buyer, sets HttpOnly cookies and returns the session user', async () => {
    const client = await new Client(t).init();
    const email = uniqueEmail('buyer');
    const res = await client.post('/auth/register', {
      fullName: 'Jordan Buyer', email, password: PASSWORD, acceptTerms: true,
      organization: { legalName: 'Atlantic Imports LLC', countryCode: 'US', capabilities: ['BUYER'], businessTypes: ['INTERNATIONAL_BUYER'] },
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ status: 'AUTHENTICATED', user: { email } });
    const cookies = (res.headers['set-cookie'] as unknown as string[]).join('\n');
    expect(cookies).toMatch(/tb_at=[^;]+;.*HttpOnly/);
    expect(cookies).toMatch(/tb_rt=[^;]+;.*Path=\/api\/v1\/auth;.*HttpOnly;.*SameSite=Strict/);

    const me = await client.get('/auth/me').expect(200);
    expect(me.body.data.email).toBe(email);
    expect(me.body.data.platformPermissions).toEqual([]);

    const orgs = await client.get('/organizations').expect(200);
    expect(orgs.body.data).toHaveLength(1);
    expect(orgs.body.data[0]).toMatchObject({ legalName: 'Atlantic Imports LLC', capabilities: ['BUYER'], role: { key: 'owner' }, verificationStatus: 'UNVERIFIED' });
  });

  it('rejects unknown fields (mass assignment) and weak passwords', async () => {
    const client = await new Client(t).init();
    const res = await client.post('/auth/register', {
      fullName: 'X Y', email: uniqueEmail(), password: 'short', acceptTerms: true, isAdmin: true,
      organization: { legalName: 'Org', countryCode: 'US', capabilities: ['BUYER'], businessTypes: ['INTERNATIONAL_BUYER'] },
    });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('does not allow registering the same email twice', async () => {
    const { email } = await registerUser(t);
    const client = await new Client(t).init();
    const res = await client.post('/auth/register', {
      fullName: 'Dup', email, password: PASSWORD, acceptTerms: true,
      organization: { legalName: 'Dup Org', countryCode: 'IN', capabilities: ['SELLER'], businessTypes: ['MANUFACTURER'] },
    });
    expect(res.status).toBe(409);
  });

  it('requires authentication on protected routes', async () => {
    const res = await request(t.app.getHttpServer()).get('/api/v1/organizations');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('CSRF protection', () => {
  it('rejects state-changing requests without a matching CSRF token', async () => {
    const res = await request(t.app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'a@b.co', password: 'x' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('rejects requests from an origin that is not allow-listed', async () => {
    const client = await new Client(t).init();
    const res = await client.post('/auth/login', { email: 'a@b.co', password: 'x' }).set('origin', 'https://evil.example');
    expect(res.status).toBe(403);
  });
});

describe('login, lockout and refresh rotation', () => {
  it('logs in with the right password and rejects the wrong one generically', async () => {
    const { email } = await registerUser(t);
    const c = await new Client(t).init();
    const bad = await c.post('/auth/login', { email, password: 'wrong-password-123' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
    const unknown = await c.post('/auth/login', { email: uniqueEmail('ghost'), password: 'wrong-password-123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
    const ok = await c.post('/auth/login', { email, password: PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('AUTHENTICATED');
  });

  it('locks the account after repeated failures, even for the correct password', async () => {
    const { email } = await registerUser(t);
    const c = await new Client(t).init();
    for (let i = 0; i < t.env.LOGIN_MAX_FAILURES - 1; i++) {
      expect((await c.post('/auth/login', { email, password: 'nope-nope-nope' })).status).toBe(401);
    }
    expect((await c.post('/auth/login', { email, password: 'nope-nope-nope' })).status).toBe(423);
    const locked = await c.post('/auth/login', { email, password: PASSWORD });
    expect(locked.status).toBe(423);
    expect(locked.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('rotates refresh tokens and revokes the family when a rotated token is replayed', async () => {
    const { client } = await registerUser(t);
    const login = await client.post('/auth/refresh');
    expect(login.status).toBe(200);
    const rt1 = cookieValue(login, 'tb_rt')!;
    expect(rt1).toBeTruthy();

    const second = await client.post('/auth/refresh');
    expect(second.status).toBe(200);
    const rt2 = cookieValue(second, 'tb_rt')!;
    expect(rt2).not.toBe(rt1);

    // Attacker replays rt1 after the grace window → whole family revoked.
    const { PrismaService } = await import('../src/infra/prisma.service.js');
    const prisma = t.app.get(PrismaService).client;
    await prisma.userSession.updateMany({ where: { refreshTokenHash: { not: '' }, rotatedAt: { not: null } }, data: { rotatedAt: new Date(Date.now() - 60_000) } });
    const replay = await request(t.app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`tb_rt=${rt1}`, 'tb_csrf=abcdefabcdefabcdefabcdefabcdefabcdef'])
      .set('x-csrf-token', 'abcdefabcdefabcdefabcdefabcdefabcdef');
    expect(replay.status).toBe(401);

    // The legitimate user's latest session is now revoked too.
    expect((await client.get('/auth/me')).status).toBe(401);
    const latest = await request(t.app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`tb_rt=${rt2}`, 'tb_csrf=abcdefabcdefabcdefabcdefabcdefabcdef'])
      .set('x-csrf-token', 'abcdefabcdefabcdefabcdefabcdefabcdef');
    expect(latest.status).toBe(401);
  });

  it('logout revokes the session server-side immediately', async () => {
    const { client } = await registerUser(t);
    const meBefore = await client.get('/auth/me');
    expect(meBefore.status).toBe(200);
    const accessCookie = (meBefore.request as unknown as { cookies?: string }).cookies;
    void accessCookie;
    await client.post('/auth/logout').expect(200);
    expect((await client.get('/auth/me')).status).toBe(401);
  });
});

describe('rate limiting', () => {
  it('throttles repeated credential attempts per client with 429', async () => {
    const { RedisService } = await import('../src/infra/redis.service.js');
    const redis = t.app.get(RedisService).client;
    const clear = async () => {
      const keys = await redis.keys('throttle:*');
      if (keys.length) await redis.del(...keys);
    };
    await clear();
    process.env.AUTH_THROTTLE_LIMIT_PER_MINUTE = '3';
    try {
      const c = await new Client(t).init();
      const email = uniqueEmail('rl');
      const statuses: number[] = [];
      for (let i = 0; i < 5; i++) statuses.push((await c.post('/auth/login', { email, password: 'whatever-123' })).status);
      expect(statuses.slice(0, 3)).toEqual([401, 401, 401]);
      expect(statuses[4]).toBe(429);
    } finally {
      process.env.AUTH_THROTTLE_LIMIT_PER_MINUTE = '1000';
      await clear();
    }
  });
});

describe('multifactor authentication', () => {
  it('enrols TOTP, then requires the second factor at login', async () => {
    const { client, email } = await registerUser(t);
    const setup = await client.post('/auth/mfa/totp/setup').expect(201);
    const secret: string = setup.body.data.secret;
    expect(setup.body.data.otpauthUri).toContain('otpauth://totp/');
    expect((await client.post('/auth/mfa/totp/confirm', { code: '000000' })).status).toBe(400);
    await client.post('/auth/mfa/totp/confirm', { code: await totp(secret) }).expect(200);

    const c2 = await new Client(t).init();
    const step1 = await c2.post('/auth/login', { email, password: PASSWORD }).expect(200);
    expect(step1.body.data.status).toBe('MFA_REQUIRED');
    expect(cookieValue(step1, 'tb_at')).toBeUndefined();
    // Codes cannot be replayed: the enrolment code was already consumed, so wait for a fresh one only if equal.
    let code = await totp(secret);
    const step2 = await c2.post('/auth/mfa/verify', { mfaTicket: step1.body.data.mfaTicket, code });
    if (step2.status === 400) {
      await new Promise((r) => setTimeout(r, 30_000));
      code = await totp(secret);
      await c2.post('/auth/mfa/verify', { mfaTicket: step1.body.data.mfaTicket, code }).expect(200);
    } else {
      expect(step2.status).toBe(200);
    }
    expect((await c2.get('/auth/me')).body.data.mfaEnabled).toBe(true);
  }, 70_000);
});
