import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { cursorQuerySchema, suspendSchema } from '@tradebridge/validation';
import type { z } from 'zod';
import { CurrentAuth, Req, RequirePlatformPermissions, RequireReauth } from '../../common/decorators/auth.decorators.js';
import { Errors } from '../../common/errors.js';
import { ZodPipe } from '../../common/pipes/zod.pipe.js';
import type { AppRequest, AuthContext } from '../../common/request.js';
import { PrismaService } from '../../infra/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { metaOf } from '../auth/auth.controller.js';

/** Platform administration. Every route requires an explicit platform permission. */
@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  @Get('overview')
  @RequirePlatformPermissions('platform.orgs.read')
  async overview() {
    const [organizations, users, pendingVerifications, suspended] = await Promise.all([
      this.prisma.client.organization.count({ where: { deletedAt: null } }),
      this.prisma.client.user.count({ where: { deletedAt: null } }),
      this.prisma.client.verificationRequest.count({ where: { status: { in: ['SUBMITTED', 'IN_REVIEW'] } } }),
      this.prisma.client.organization.count({ where: { status: 'SUSPENDED' } }),
    ]);
    return { organizations, users, pendingVerifications, suspendedOrganizations: suspended };
  }

  @Get('organizations')
  @RequirePlatformPermissions('platform.orgs.read')
  async organizations(@Query(new ZodPipe(cursorQuerySchema)) q: z.infer<typeof cursorQuerySchema>) {
    const rows = await this.prisma.client.organization.findMany({
      orderBy: { id: 'desc' },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      select: {
        id: true, slug: true, legalName: true, displayName: true, countryCode: true, capabilities: true, businessTypes: true,
        status: true, verificationStatus: true, createdAt: true, _count: { select: { members: true } },
      },
    });
    const page = rows.slice(0, q.limit);
    return { data: page, meta: { nextCursor: rows.length > q.limit ? (page.at(-1)?.id ?? null) : null } };
  }

  @Post('organizations/:id/suspend')
  @HttpCode(200)
  @RequirePlatformPermissions('platform.orgs.suspend')
  @RequireReauth()
  async suspend(@CurrentAuth() auth: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body(new ZodPipe(suspendSchema)) body: { reason: string }, @Req() req: AppRequest) {
    const meta = metaOf(req);
    await this.prisma.client.$transaction(async (tx) => {
      const r = await tx.organization.updateMany({ where: { id, status: 'ACTIVE' }, data: { status: 'SUSPENDED' } });
      if (!r.count) throw Errors.notFound('Active organization');
      await this.audit.record(tx, { action: 'admin.organization_suspended', actorUserId: auth.userId, organizationId: id, targetType: 'organization', targetId: id, metadata: { reason: body.reason }, ipAddress: meta.ip, userAgent: meta.userAgent, requestId: meta.requestId });
    });
    return { ok: true };
  }

  @Post('organizations/:id/reinstate')
  @HttpCode(200)
  @RequirePlatformPermissions('platform.orgs.suspend')
  @RequireReauth()
  async reinstate(@CurrentAuth() auth: AuthContext, @Param('id', new ParseUUIDPipe()) id: string, @Body(new ZodPipe(suspendSchema)) body: { reason: string }, @Req() req: AppRequest) {
    const meta = metaOf(req);
    await this.prisma.client.$transaction(async (tx) => {
      const r = await tx.organization.updateMany({ where: { id, status: 'SUSPENDED' }, data: { status: 'ACTIVE' } });
      if (!r.count) throw Errors.notFound('Suspended organization');
      await this.audit.record(tx, { action: 'admin.organization_reinstated', actorUserId: auth.userId, organizationId: id, targetType: 'organization', targetId: id, metadata: { reason: body.reason }, ipAddress: meta.ip, requestId: meta.requestId });
    });
    return { ok: true };
  }

  @Get('audit-logs')
  @RequirePlatformPermissions('platform.audit.read')
  async auditLogs(@Query(new ZodPipe(cursorQuerySchema)) q: z.infer<typeof cursorQuerySchema>) {
    const rows = await this.prisma.client.auditLog.findMany({
      orderBy: { sequence: 'desc' },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      include: { actor: { select: { email: true } } },
    });
    const page = rows.slice(0, q.limit);
    return {
      data: page.map(({ actor, sequence, ...r }) => ({ ...r, sequence: sequence.toString(), actorEmail: actor?.email ?? null })),
      meta: { nextCursor: rows.length > q.limit ? (page.at(-1)?.id ?? null) : null },
    };
  }

  @Get('audit-logs/verify')
  @RequirePlatformPermissions('platform.audit.read')
  verifyAudit() {
    return this.audit.verify();
  }
}
