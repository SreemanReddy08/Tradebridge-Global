import { Body, Controller, Get, HttpCode, Inject, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { LoginResult, SessionUser } from '@tradebridge/types';
import {
  loginSchema, mfaConfirmSchema, mfaLoginSchema, reauthSchema, registerSchema,
  type LoginInput, type RegisterInput,
} from '@tradebridge/validation';
import { randomToken } from '@tradebridge/security/server';
import type { Response } from 'express';
import type { z } from 'zod';
import { ENV, type Env } from '../../config/env.js';
import { CurrentAuth, Public, Req, RequireReauth } from '../../common/decorators/auth.decorators.js';
import { Errors } from '../../common/errors.js';
import { ZodPipe } from '../../common/pipes/zod.pipe.js';
import { clientIp, type AppRequest, type AuthContext } from '../../common/request.js';
import { AuthService, type IssuedSession, type RequestMeta } from './auth.service.js';
import { clearSessionCookies, cookieNames, setCsrfCookie, setSessionCookies } from './cookies.js';

/** Per-IP limit for credential endpoints (brute force / credential stuffing). Account lockout adds a per-account limit. */
const authLimit = () => Number(process.env.AUTH_THROTTLE_LIMIT_PER_MINUTE ?? 10);
const STRICT = { default: { limit: authLimit, ttl: 60_000 } };

export function metaOf(req: AppRequest): RequestMeta {
  return { ip: clientIp(req), userAgent: req.header('user-agent') ?? null, requestId: req.id };
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, @Inject(ENV) private readonly env: Env) {}

  private respond(res: Response, s: IssuedSession): LoginResult {
    setSessionCookies(res, this.env, s.accessToken, s.refreshToken, s.refreshExpiresAt);
    return { status: 'AUTHENTICATED', user: s.user };
  }

  @Public()
  @Get('csrf')
  @ApiOperation({ summary: 'Issue a CSRF token (double-submit cookie). Call before any state-changing request.' })
  csrf(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response): { csrfToken: string } {
    const existing = (req.cookies as Record<string, string> | undefined)?.[cookieNames(this.env).csrf];
    const token = existing && existing.length >= 32 ? existing : randomToken(32);
    setCsrfCookie(res, this.env, token);
    return { csrfToken: token };
  }

  @Public()
  @Throttle(STRICT)
  @Post('register')
  @ApiOperation({ summary: 'Register a user together with their first business organization' })
  async register(
    @Body(new ZodPipe(registerSchema)) body: RegisterInput,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResult> {
    return this.respond(res, await this.auth.register(body, metaOf(req)));
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post('login')
  async login(@Body(new ZodPipe(loginSchema)) body: LoginInput, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response): Promise<LoginResult> {
    const result = await this.auth.login(body, metaOf(req));
    if ('mfaTicket' in result) return { status: 'MFA_REQUIRED', mfaTicket: result.mfaTicket };
    return this.respond(res, result);
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post('mfa/verify')
  async verifyMfa(
    @Body(new ZodPipe(mfaLoginSchema)) body: z.infer<typeof mfaLoginSchema>,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResult> {
    return this.respond(res, await this.auth.verifyMfaLogin(body.mfaTicket, body.code, metaOf(req)));
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: AppRequest, @Res({ passthrough: true }) res: Response): Promise<LoginResult> {
    const token = (req.cookies as Record<string, string> | undefined)?.[cookieNames(this.env).refresh];
    if (!token) throw Errors.unauthenticated();
    try {
      return this.respond(res, await this.auth.refresh(token, metaOf(req)));
    } catch (e) {
      clearSessionCookies(res, this.env);
      throw e;
    }
  }

  @HttpCode(200)
  @Post('logout')
  async logout(@CurrentAuth() auth: AuthContext, @Req() req: AppRequest, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    await this.auth.logout(auth.sessionId, auth.userId, metaOf(req));
    clearSessionCookies(res, this.env);
    return { ok: true };
  }

  @Get('me')
  me(@CurrentAuth() auth: AuthContext): Promise<SessionUser> {
    return this.auth.me(auth.userId);
  }

  @Throttle(STRICT)
  @HttpCode(200)
  @Post('reauth')
  @ApiOperation({ summary: 'Step-up authentication before sensitive actions' })
  async reauth(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(reauthSchema)) body: z.infer<typeof reauthSchema>, @Req() req: AppRequest): Promise<{ ok: true }> {
    await this.auth.reauthenticate(auth.userId, auth.sessionId, body.password, body.code, metaOf(req));
    return { ok: true };
  }

  @Post('mfa/totp/setup')
  setupTotp(@CurrentAuth() auth: AuthContext): Promise<{ otpauthUri: string; secret: string }> {
    return this.auth.setupTotp(auth.userId);
  }

  @HttpCode(200)
  @Post('mfa/totp/confirm')
  async confirmTotp(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(mfaConfirmSchema)) body: { code: string }, @Req() req: AppRequest): Promise<{ ok: true }> {
    await this.auth.confirmTotp(auth.userId, body.code, metaOf(req));
    return { ok: true };
  }

  @RequireReauth()
  @HttpCode(200)
  @Post('mfa/totp/disable')
  async disableTotp(@CurrentAuth() auth: AuthContext, @Req() req: AppRequest): Promise<{ ok: true }> {
    await this.auth.disableTotp(auth.userId, metaOf(req));
    return { ok: true };
  }
}
