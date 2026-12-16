import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ENV, type Env } from '../../config/env.js';
import { PrismaService } from '../../infra/prisma.service.js';
import { cookieNames } from '../../modules/auth/cookies.js';
import { TokenService } from '../../modules/auth/token.service.js';
import { IS_PUBLIC } from '../decorators/auth.decorators.js';
import { Errors } from '../errors.js';
import type { AppRequest } from '../request.js';

/**
 * Authenticates every non-public route. The JWT alone is not trusted: the session row is
 * checked on each request so logout, suspension and token-reuse revocation take effect
 * immediately rather than at access-token expiry.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    const token = (req.cookies as Record<string, string> | undefined)?.[cookieNames(this.env).access];
    if (!token) throw Errors.unauthenticated();
    const claims = await this.tokens.verifyAccess(token);
    if (!claims) throw Errors.unauthenticated('Session expired');

    const session = await this.prisma.client.userSession.findUnique({
      where: { id: claims.sid },
      select: { id: true, userId: true, revokedAt: true, expiresAt: true, authenticatedAt: true, user: { select: { email: true, status: true, deletedAt: true } } },
    });
    if (
      !session ||
      session.userId !== claims.sub ||
      session.revokedAt ||
      session.expiresAt < new Date() ||
      session.user.status !== 'ACTIVE' ||
      session.user.deletedAt
    ) {
      throw Errors.unauthenticated('Session is no longer valid');
    }
    req.auth = { userId: session.userId, sessionId: session.id, email: session.user.email, authenticatedAt: session.authenticatedAt };
    return true;
  }
}
