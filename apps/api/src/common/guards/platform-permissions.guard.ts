import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ENV, type Env } from '../../config/env.js';
import { PrismaService } from '../../infra/prisma.service.js';
import { PLATFORM_PERMISSIONS_KEY, REQUIRE_REAUTH } from '../decorators/auth.decorators.js';
import { Errors } from '../errors.js';
import type { AppRequest } from '../request.js';

export async function loadPlatformPermissions(prisma: PrismaService, userId: string): Promise<{ roles: string[]; permissions: Set<string> }> {
  const assignments = await prisma.client.platformRoleAssignment.findMany({
    where: { userId },
    select: { role: { select: { key: true, permissions: { select: { permission: { select: { key: true } } } } } } },
  });
  return {
    roles: assignments.map((a) => a.role.key),
    permissions: new Set(assignments.flatMap((a) => a.role.permissions.map((p) => p.permission.key))),
  };
}

/** Staff-only routes. Customers never hold platform permissions, so they always get 403. */
@Injectable()
export class PlatformPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(PLATFORM_PERMISSIONS_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!required) return true;
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (!req.auth) throw Errors.unauthenticated();
    const { permissions } = await loadPlatformPermissions(this.prisma, req.auth.userId);
    req.platformPermissions = permissions;
    if (!required.every((p) => permissions.has(p))) throw Errors.forbidden();
    return true;
  }
}

/** Step-up authentication for sensitive actions (suspensions, admin grants, MFA changes). */
@Injectable()
export class ReauthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @Inject(ENV) private readonly env: Env) {}

  canActivate(ctx: ExecutionContext): boolean {
    if (!this.reflector.getAllAndOverride<boolean>(REQUIRE_REAUTH, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (!req.auth) throw Errors.unauthenticated();
    const age = Date.now() - req.auth.authenticatedAt.getTime();
    if (age > this.env.REAUTH_WINDOW_MINUTES * 60_000) throw Errors.reauthRequired();
    return true;
  }
}
