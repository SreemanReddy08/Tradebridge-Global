import { randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { SessionUser } from '@tradebridge/types';
import type { RegisterInput, LoginInput } from '@tradebridge/validation';
import { dummyPasswordHash, hashPassword, randomToken, sha256, verifyPassword } from '@tradebridge/security/server';
import { generateSecret, generateURI, verify as verifyTotp } from 'otplib';
import { ENV, type Env } from '../../config/env.js';
import { Errors } from '../../common/errors.js';
import { PrismaService } from '../../infra/prisma.service.js';
import { RedisService } from '../../infra/redis.service.js';
import { loadPlatformPermissions } from '../../common/guards/platform-permissions.guard.js';
import { AuditService } from '../audit/audit.service.js';
import { TokenService } from './token.service.js';
import { decryptSecret, encryptSecret } from './mfa-crypto.js';

export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
  requestId: string;
}

export interface IssuedSession {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: SessionUser;
}

const MFA_TICKET_TTL_SECONDS = 300;
const REFRESH_GRACE_MS = 10_000;

export function slugify(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${base || 'org'}-${randomBytes(3).toString('hex')}`;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  // ── Registration ──────────────────────────────────────────────

  async register(input: RegisterInput, meta: RequestMeta): Promise<IssuedSession> {
    const existing = await this.prisma.client.user.findUnique({ where: { email: input.email }, select: { id: true } });
    // Generic message: we do not confirm whether an email is registered beyond what is unavoidable.
    if (existing) throw Errors.conflict('REGISTRATION_FAILED', 'Unable to register with these details. Try signing in instead.');

    const passwordHash = await hashPassword(input.password);
    const ownerRole = await this.prisma.client.role.findFirstOrThrow({ where: { key: 'owner', scope: 'ORGANIZATION', organizationId: null } });
    const o = input.organization;
    const country = await this.prisma.client.country.findUnique({ where: { code: o.countryCode } });
    if (!country) throw Errors.validation([{ path: 'organization.countryCode', message: 'Country is not supported yet' }]);

    const { userId } = await this.prisma.client.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { email: input.email, fullName: input.fullName, passwordHash } });
      const org = await tx.organization.create({
        data: {
          slug: slugify(o.legalName),
          legalName: o.legalName,
          displayName: o.displayName ?? o.legalName,
          countryCode: o.countryCode,
          capabilities: o.capabilities,
          businessTypes: o.businessTypes,
          businessProfile: { create: { companySize: o.companySize ?? null } },
          ...(o.capabilities.includes('BUYER') ? { buyerProfile: { create: {} } } : {}),
          ...(o.capabilities.includes('SELLER') ? { sellerProfile: { create: {} } } : {}),
        },
      });
      await tx.organizationMember.create({ data: { organizationId: org.id, userId: user.id, roleId: ownerRole.id } });
      const base = { actorUserId: user.id, ipAddress: meta.ip, userAgent: meta.userAgent, requestId: meta.requestId };
      await this.audit.record(tx, { ...base, action: 'user.registered', targetType: 'user', targetId: user.id });
      await this.audit.record(tx, {
        ...base,
        action: 'organization.created',
        organizationId: org.id,
        targetType: 'organization',
        targetId: org.id,
        metadata: { capabilities: o.capabilities, countryCode: o.countryCode },
      });
      return { userId: user.id };
    });
    return this.issueSession(userId, meta, { mfaVerified: false });
  }

  // ── Login ─────────────────────────────────────────────────────

  async login(input: LoginInput, meta: RequestMeta): Promise<{ mfaTicket: string } | IssuedSession> {
    const user = await this.prisma.client.user.findUnique({ where: { email: input.email } });
    if (!user || !user.passwordHash || user.deletedAt) {
      await verifyPassword(await dummyPasswordHash(), input.password); // uniform timing
      throw Errors.invalidCredentials();
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) throw Errors.accountLocked();
    if (user.status !== 'ACTIVE') throw Errors.invalidCredentials();

    const ok = await verifyPassword(user.passwordHash, input.password);
    if (!ok) {
      const failures = user.failedLoginCount + 1;
      const lock = failures >= this.env.LOGIN_MAX_FAILURES;
      await this.prisma.client.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: lock
            ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + this.env.LOGIN_LOCK_MINUTES * 60_000) }
            : { failedLoginCount: failures },
        });
        await this.audit.record(tx, {
          action: lock ? 'auth.account_locked' : 'auth.login_failed',
          actorUserId: user.id,
          targetType: 'user',
          targetId: user.id,
          ipAddress: meta.ip,
          userAgent: meta.userAgent,
          requestId: meta.requestId,
        });
      });
      throw lock ? Errors.accountLocked() : Errors.invalidCredentials();
    }

    if (user.mfaEnabledAt) {
      const ticket = randomToken(32);
      await this.redis.client.set(`mfa_ticket:${sha256(ticket)}`, user.id, 'EX', MFA_TICKET_TTL_SECONDS);
      return { mfaTicket: ticket };
    }
    return this.completeLogin(user.id, meta, false);
  }

  async verifyMfaLogin(ticket: string, code: string, meta: RequestMeta): Promise<IssuedSession> {
    const key = `mfa_ticket:${sha256(ticket)}`;
    const userId = await this.redis.client.get(key);
    if (!userId) throw Errors.unauthenticated('MFA challenge expired. Sign in again.');
    const attemptsKey = `${key}:attempts`;
    const attempts = await this.redis.client.incr(attemptsKey);
    await this.redis.client.expire(attemptsKey, MFA_TICKET_TTL_SECONDS);
    if (attempts > 5) {
      await this.redis.client.del(key);
      throw Errors.unauthenticated('Too many attempts. Sign in again.');
    }
    if (!(await this.checkTotp(userId, code))) throw Errors.badRequest('MFA_INVALID', 'The code is incorrect');
    await this.redis.client.del(key, attemptsKey);
    return this.completeLogin(userId, meta, true);
  }

  private async completeLogin(userId: string, meta: RequestMeta, mfaVerified: boolean): Promise<IssuedSession> {
    await this.prisma.client.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
      await this.audit.record(tx, {
        action: 'auth.login_succeeded',
        actorUserId: userId,
        targetType: 'user',
        targetId: userId,
        metadata: { mfa: mfaVerified },
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        requestId: meta.requestId,
      });
    });
    return this.issueSession(userId, meta, { mfaVerified });
  }

  // ── Sessions ──────────────────────────────────────────────────

  private async issueSession(
    userId: string,
    meta: RequestMeta,
    opts: { mfaVerified: boolean; familyId?: string; authenticatedAt?: Date },
  ): Promise<IssuedSession> {
    const refreshToken = randomToken(48);
    const refreshExpiresAt = new Date(Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
    const session = await this.prisma.client.userSession.create({
      data: {
        userId,
        familyId: opts.familyId ?? randomUUID(),
        refreshTokenHash: sha256(refreshToken),
        userAgent: meta.userAgent?.slice(0, 400) ?? null,
        ipAddress: meta.ip,
        mfaVerified: opts.mfaVerified,
        authenticatedAt: opts.authenticatedAt ?? new Date(),
        expiresAt: refreshExpiresAt,
      },
    });
    const accessToken = await this.tokens.signAccess({ sub: userId, sid: session.id });
    return { accessToken, refreshToken, refreshExpiresAt, user: await this.me(userId) };
  }

  /**
   * Refresh-token rotation with reuse detection. Presenting an already-rotated token
   * (outside a short grace window for concurrent tabs) revokes the entire session family.
   */
  async refresh(refreshToken: string, meta: RequestMeta): Promise<IssuedSession> {
    const session = await this.prisma.client.userSession.findUnique({ where: { refreshTokenHash: sha256(refreshToken) } });
    if (!session) throw Errors.unauthenticated();

    if (session.rotatedAt || session.revokedAt) {
      const withinGrace = session.revokedReason === 'rotated' && session.rotatedAt && Date.now() - session.rotatedAt.getTime() < REFRESH_GRACE_MS;
      if (!withinGrace) {
        await this.prisma.client.$transaction(async (tx) => {
          await tx.userSession.updateMany({
            where: { familyId: session.familyId, revokedAt: null },
            data: { revokedAt: new Date(), revokedReason: 'refresh_token_reuse' },
          });
          await this.audit.record(tx, {
            action: 'auth.refresh_token_reuse_detected',
            actorUserId: session.userId,
            targetType: 'session_family',
            targetId: session.familyId,
            ipAddress: meta.ip,
            userAgent: meta.userAgent,
            requestId: meta.requestId,
          });
        });
        this.logger.warn({ msg: 'Refresh token reuse detected; family revoked', familyId: session.familyId, requestId: meta.requestId });
      }
      throw Errors.unauthenticated('Session is no longer valid');
    }
    if (session.expiresAt < new Date()) throw Errors.unauthenticated('Session expired');

    const now = new Date();
    const claimed = await this.prisma.client.userSession.updateMany({
      where: { id: session.id, rotatedAt: null, revokedAt: null },
      data: { rotatedAt: now, revokedAt: now, revokedReason: 'rotated' },
    });
    if (claimed.count !== 1) throw Errors.unauthenticated('Session is no longer valid');

    const user = await this.prisma.client.user.findUnique({ where: { id: session.userId }, select: { status: true, deletedAt: true } });
    if (!user || user.status !== 'ACTIVE' || user.deletedAt) throw Errors.unauthenticated();

    return this.issueSession(session.userId, meta, {
      mfaVerified: session.mfaVerified,
      familyId: session.familyId,
      authenticatedAt: session.authenticatedAt,
    });
  }

  async logout(sessionId: string, userId: string, meta: RequestMeta): Promise<void> {
    const session = await this.prisma.client.userSession.findUnique({ where: { id: sessionId }, select: { familyId: true } });
    if (!session) return;
    await this.prisma.client.$transaction(async (tx) => {
      await tx.userSession.updateMany({ where: { familyId: session.familyId, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'logout' } });
      await this.audit.record(tx, { action: 'auth.logout', actorUserId: userId, targetType: 'user', targetId: userId, ipAddress: meta.ip, requestId: meta.requestId });
    });
  }

  async reauthenticate(userId: string, sessionId: string, password: string, code: string | undefined, meta: RequestMeta): Promise<void> {
    const user = await this.prisma.client.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.passwordHash || !(await verifyPassword(user.passwordHash, password))) {
      await this.audit.recordStandalone({ action: 'auth.reauth_failed', actorUserId: userId, ipAddress: meta.ip, requestId: meta.requestId });
      throw Errors.invalidCredentials();
    }
    if (user.mfaEnabledAt && (!code || !(await this.checkTotp(userId, code)))) throw Errors.badRequest('MFA_INVALID', 'A valid authenticator code is required');
    await this.prisma.client.$transaction(async (tx) => {
      await tx.userSession.update({ where: { id: sessionId }, data: { authenticatedAt: new Date() } });
      await this.audit.record(tx, { action: 'auth.reauthenticated', actorUserId: userId, ipAddress: meta.ip, requestId: meta.requestId });
    });
  }

  async me(userId: string): Promise<SessionUser> {
    const user = await this.prisma.client.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, fullName: true, mfaEnabledAt: true },
    });
    const { roles, permissions } = await loadPlatformPermissions(this.prisma, userId);
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      mfaEnabled: Boolean(user.mfaEnabledAt),
      platformRoles: roles,
      platformPermissions: [...permissions],
    };
  }

  // ── MFA (TOTP) ───────────────────────────────────────────────

  async setupTotp(userId: string): Promise<{ otpauthUri: string; secret: string }> {
    const user = await this.prisma.client.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.mfaEnabledAt) throw Errors.conflict('MFA_ALREADY_ENABLED', 'Multifactor authentication is already enabled');
    const secret = generateSecret();
    await this.prisma.client.user.update({ where: { id: userId }, data: { mfaTotpSecretEnc: encryptSecret(secret, this.env.MFA_ENCRYPTION_KEY) } });
    return { otpauthUri: generateURI({ issuer: 'TradeBridge Global', label: user.email, secret }), secret };
  }

  async confirmTotp(userId: string, code: string, meta: RequestMeta): Promise<void> {
    if (!(await this.checkTotp(userId, code))) throw Errors.badRequest('MFA_INVALID', 'The code is incorrect');
    await this.prisma.client.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { mfaEnabledAt: new Date() } });
      await this.audit.record(tx, { action: 'auth.mfa_enabled', actorUserId: userId, targetType: 'user', targetId: userId, ipAddress: meta.ip, requestId: meta.requestId });
    });
  }

  async disableTotp(userId: string, meta: RequestMeta): Promise<void> {
    await this.prisma.client.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { mfaEnabledAt: null, mfaTotpSecretEnc: null } });
      await this.audit.record(tx, { action: 'auth.mfa_disabled', actorUserId: userId, targetType: 'user', targetId: userId, ipAddress: meta.ip, requestId: meta.requestId });
    });
  }

  private async checkTotp(userId: string, code: string): Promise<boolean> {
    const user = await this.prisma.client.user.findUnique({ where: { id: userId }, select: { mfaTotpSecretEnc: true } });
    if (!user?.mfaTotpSecretEnc) return false;
    const secret = decryptSecret(user.mfaTotpSecretEnc, this.env.MFA_ENCRYPTION_KEY);
    // Prevent replay of a code within its validity window.
    const replayKey = `totp_used:${userId}:${code}`;
    const result = await verifyTotp({ secret, token: code, epochTolerance: 30 });
    if (!result.valid) return false;
    const fresh = await this.redis.client.set(replayKey, '1', 'EX', 90, 'NX');
    return fresh === 'OK';
  }
}
