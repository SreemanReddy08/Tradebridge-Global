import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { safeEqual } from '@tradebridge/security/server';
import { ENV, type Env } from '../../config/env.js';
import { cookieNames } from '../../modules/auth/cookies.js';
import { SKIP_CSRF } from '../decorators/auth.decorators.js';
import { Errors } from '../errors.js';
import type { AppRequest } from '../request.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-submit CSRF protection plus an Origin allow-list check on every state-changing
 * request (including login/register, which prevents login-CSRF).
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @Inject(ENV) private readonly env: Env) {}

  canActivate(ctx: ExecutionContext): boolean {
    if (ctx.getType() !== 'http') return true;
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (SAFE.has(req.method)) return true;
    if (this.reflector.getAllAndOverride<boolean>(SKIP_CSRF, [ctx.getHandler(), ctx.getClass()])) return true;

    const origin = req.header('origin');
    if (origin && !this.env.CORS_ORIGINS.includes(origin)) throw Errors.csrf();

    const cookie = (req.cookies as Record<string, string> | undefined)?.[cookieNames(this.env).csrf];
    const header = req.header('x-csrf-token');
    if (!cookie || !header || !safeEqual(cookie, header)) throw Errors.csrf();
    return true;
  }
}
