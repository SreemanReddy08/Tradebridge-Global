import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../infra/prisma.service.js';
import { ORG_PERMISSIONS_KEY } from '../decorators/auth.decorators.js';
import { Errors } from '../errors.js';
import type { AppRequest } from '../request.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Tenant boundary. Resolves the caller's ACTIVE membership in :orgId and its permissions.
 *  - not a member (or org missing/suspended) → 404, so organization ids cannot be probed
 *  - member without the permission           → 403
 */
@Injectable()
export class OrgPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(ORG_PERMISSIONS_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!required) return true;
    const req = ctx.switchToHttp().getRequest<AppRequest>();
    if (!req.auth) throw Errors.unauthenticated();
    const orgId = (req.params as Record<string, string | undefined>).orgId;
    if (!orgId || !UUID.test(orgId)) throw Errors.notFound('Organization');

    const member = await this.prisma.client.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId: orgId, userId: req.auth.userId } },
      select: {
        id: true,
        status: true,
        organization: { select: { status: true, deletedAt: true } },
        role: { select: { key: true, rank: true, permissions: { select: { permission: { select: { key: true } } } } } },
      },
    });
    if (!member || member.status !== 'ACTIVE' || member.organization.status !== 'ACTIVE' || member.organization.deletedAt) {
      throw Errors.notFound('Organization');
    }
    const permissions = new Set(member.role.permissions.map((p) => p.permission.key));
    req.org = { organizationId: orgId, memberId: member.id, roleKey: member.role.key, roleRank: member.role.rank, permissions };
    if (!required.every((p) => permissions.has(p))) throw Errors.forbidden();
    return true;
  }
}
