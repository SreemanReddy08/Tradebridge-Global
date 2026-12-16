import { Inject, Injectable } from '@nestjs/common';
import type { AuditLogView, InvitationView, MemberView, OrganizationSummary } from '@tradebridge/types';
import type { z } from 'zod';
import type { createOrganizationSchema, updateOrganizationSchema } from '@tradebridge/validation';
import { randomToken, sha256 } from '@tradebridge/security/server';
import { ENV, type Env } from '../../config/env.js';
import { Errors } from '../../common/errors.js';
import type { AuthContext, OrgContext } from '../../common/request.js';
import { PrismaService } from '../../infra/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { slugify } from '../auth/auth.service.js';
import { NotificationQueue } from '../notifications/notification-queue.js';

const INVITATION_TTL_DAYS = 7;

/**
 * Every query here is scoped by the organizationId that OrgPermissionsGuard has already
 * verified the caller belongs to. Never accept an organization id from the body.
 */
@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationQueue,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async listMine(userId: string): Promise<OrganizationSummary[]> {
    const memberships = await this.prisma.client.organizationMember.findMany({
      where: { userId, status: 'ACTIVE', organization: { deletedAt: null } },
      orderBy: { joinedAt: 'asc' },
      select: {
        organization: true,
        role: { select: { key: true, name: true, permissions: { select: { permission: { select: { key: true } } } } } },
      },
    });
    return memberships.map(({ organization: o, role }) => ({
      id: o.id,
      slug: o.slug,
      legalName: o.legalName,
      displayName: o.displayName,
      countryCode: o.countryCode,
      capabilities: o.capabilities,
      businessTypes: o.businessTypes,
      verificationStatus: o.verificationStatus,
      status: o.status,
      role: { key: role.key, name: role.name },
      permissions: role.permissions.map((p) => p.permission.key),
    }));
  }

  async create(auth: AuthContext, input: z.infer<typeof createOrganizationSchema>, meta: RequestMeta): Promise<{ id: string }> {
    const ownerRole = await this.prisma.client.role.findFirstOrThrow({ where: { key: 'owner', scope: 'ORGANIZATION', organizationId: null } });
    return this.prisma.client.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          slug: slugify(input.legalName),
          legalName: input.legalName,
          displayName: input.displayName ?? input.legalName,
          countryCode: input.countryCode,
          capabilities: input.capabilities,
          businessTypes: input.businessTypes,
          businessProfile: { create: { companySize: input.companySize ?? null } },
          ...(input.capabilities.includes('BUYER') ? { buyerProfile: { create: {} } } : {}),
          ...(input.capabilities.includes('SELLER') ? { sellerProfile: { create: {} } } : {}),
        },
      });
      await tx.organizationMember.create({ data: { organizationId: org.id, userId: auth.userId, roleId: ownerRole.id } });
      await this.audit.record(tx, { action: 'organization.created', actorUserId: auth.userId, organizationId: org.id, targetType: 'organization', targetId: org.id, ipAddress: meta.ip, requestId: meta.requestId });
      return { id: org.id };
    });
  }

  async get(orgId: string) {
    const org = await this.prisma.client.organization.findUniqueOrThrow({
      where: { id: orgId },
      include: { businessProfile: true, buyerProfile: true, sellerProfile: true, country: { select: { name: true } } },
    });
    // Hashed identifiers never leave the API.
    const { businessProfile, ...rest } = org;
    const profile = businessProfile ? (({ gstinHash: _g, iecHash: _i, taxIdHash: _t, ...p }) => p)(businessProfile) : null;
    return { ...rest, businessProfile: profile };
  }

  async update(auth: AuthContext, org: OrgContext, input: z.infer<typeof updateOrganizationSchema>, meta: RequestMeta) {
    const { displayName, ...profile } = input;
    await this.prisma.client.$transaction(async (tx) => {
      if (displayName) await tx.organization.update({ where: { id: org.organizationId }, data: { displayName } });
      if (Object.keys(profile).length) {
        await tx.businessProfile.upsert({ where: { organizationId: org.organizationId }, create: { organizationId: org.organizationId, ...profile }, update: profile });
      }
      await this.audit.record(tx, { action: 'organization.updated', actorUserId: auth.userId, organizationId: org.organizationId, targetType: 'organization', targetId: org.organizationId, metadata: { fields: Object.keys(input) }, ipAddress: meta.ip, requestId: meta.requestId });
    });
    return this.get(org.organizationId);
  }

  // ── Members ──────────────────────────────────────────────────

  async listMembers(orgId: string): Promise<MemberView[]> {
    const rows = await this.prisma.client.organizationMember.findMany({
      where: { organizationId: orgId },
      orderBy: { joinedAt: 'asc' },
      include: { user: { select: { email: true, fullName: true } }, role: { select: { id: true, key: true, name: true } } },
    });
    return rows.map((m) => ({
      id: m.id,
      userId: m.userId,
      email: m.user.email,
      fullName: m.user.fullName,
      role: m.role,
      status: m.status,
      joinedAt: m.joinedAt.toISOString(),
    }));
  }

  private async resolveAssignableRole(org: OrgContext, roleKey: string) {
    const role = await this.prisma.client.role.findFirst({
      where: { key: roleKey, scope: 'ORGANIZATION', OR: [{ organizationId: null }, { organizationId: org.organizationId }] },
    });
    if (!role) throw Errors.validation([{ path: 'roleKey', message: 'Unknown role' }]);
    // Privilege escalation guard: nobody can grant a role above their own.
    if (role.rank > org.roleRank) throw Errors.forbidden('You cannot grant a role with more privileges than your own');
    return role;
  }

  async updateMemberRole(auth: AuthContext, org: OrgContext, memberId: string, roleKey: string, meta: RequestMeta): Promise<MemberView[]> {
    const member = await this.prisma.client.organizationMember.findFirst({
      where: { id: memberId, organizationId: org.organizationId },
      include: { role: true },
    });
    if (!member) throw Errors.notFound('Member');
    if (member.userId === auth.userId) throw Errors.forbidden('You cannot change your own role');
    if (member.role.rank > org.roleRank) throw Errors.forbidden('You cannot modify a member with more privileges than your own');
    const role = await this.resolveAssignableRole(org, roleKey);
    await this.prisma.client.$transaction(async (tx) => {
      if (member.role.key === 'owner' && role.key !== 'owner') await this.assertNotLastOwner(tx, org.organizationId);
      await tx.organizationMember.update({ where: { id: member.id }, data: { roleId: role.id } });
      await this.audit.record(tx, {
        action: 'member.role_changed', actorUserId: auth.userId, organizationId: org.organizationId, targetType: 'member', targetId: member.id,
        metadata: { from: member.role.key, to: role.key }, ipAddress: meta.ip, requestId: meta.requestId,
      });
    });
    return this.listMembers(org.organizationId);
  }

  async removeMember(auth: AuthContext, org: OrgContext, memberId: string, meta: RequestMeta): Promise<void> {
    const member = await this.prisma.client.organizationMember.findFirst({ where: { id: memberId, organizationId: org.organizationId }, include: { role: true } });
    if (!member) throw Errors.notFound('Member');
    if (member.role.rank > org.roleRank) throw Errors.forbidden('You cannot remove a member with more privileges than your own');
    await this.prisma.client.$transaction(async (tx) => {
      if (member.role.key === 'owner') await this.assertNotLastOwner(tx, org.organizationId);
      await tx.organizationMember.delete({ where: { id: member.id } });
      await this.audit.record(tx, { action: 'member.removed', actorUserId: auth.userId, organizationId: org.organizationId, targetType: 'member', targetId: member.id, metadata: { userId: member.userId }, ipAddress: meta.ip, requestId: meta.requestId });
    });
  }

  private async assertNotLastOwner(tx: Parameters<Parameters<PrismaService['client']['$transaction']>[0]>[0], orgId: string): Promise<void> {
    const owners = await tx.organizationMember.count({ where: { organizationId: orgId, status: 'ACTIVE', role: { key: 'owner', organizationId: null } } });
    if (owners <= 1) throw Errors.conflict('LAST_OWNER', 'An organization must keep at least one owner');
  }

  // ── Invitations ──────────────────────────────────────────────

  async listInvitations(orgId: string): Promise<InvitationView[]> {
    const rows = await this.prisma.client.invitation.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { role: { select: { key: true, name: true } } },
    });
    return rows.map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      expiresAt: i.expiresAt.toISOString(),
      status: i.status === 'PENDING' && i.expiresAt < new Date() ? 'EXPIRED' : i.status,
    }));
  }

  async invite(auth: AuthContext, org: OrgContext, email: string, roleKey: string, meta: RequestMeta): Promise<InvitationView> {
    const role = await this.resolveAssignableRole(org, roleKey);
    const alreadyMember = await this.prisma.client.organizationMember.findFirst({ where: { organizationId: org.organizationId, user: { email } } });
    if (alreadyMember) throw Errors.conflict('ALREADY_MEMBER', 'This person is already a member');
    const token = randomToken(32);
    const organization = await this.prisma.client.organization.findUniqueOrThrow({ where: { id: org.organizationId }, select: { displayName: true } });

    const invitation = await this.prisma.client.$transaction(async (tx) => {
      // Re-inviting replaces the previous pending invitation.
      await tx.invitation.updateMany({ where: { organizationId: org.organizationId, email, status: 'PENDING' }, data: { status: 'REVOKED' } });
      const inv = await tx.invitation.create({
        data: {
          organizationId: org.organizationId,
          email,
          roleId: role.id,
          tokenHash: sha256(token),
          invitedById: auth.userId,
          expiresAt: new Date(Date.now() + INVITATION_TTL_DAYS * 86_400_000),
        },
      });
      await this.audit.record(tx, { action: 'member.invited', actorUserId: auth.userId, organizationId: org.organizationId, targetType: 'invitation', targetId: inv.id, metadata: { role: role.key }, ipAddress: meta.ip, requestId: meta.requestId });
      return inv;
    });
    await this.notifications.enqueueEmail({
      template: 'invitation',
      to: email,
      data: { organization: organization.displayName, role: role.name, acceptUrl: `${this.env.WEB_APP_URL}/invitations/accept#token=${token}` },
    });
    return { id: invitation.id, email, role: { key: role.key, name: role.name }, expiresAt: invitation.expiresAt.toISOString(), status: 'PENDING' };
  }

  async revokeInvitation(auth: AuthContext, org: OrgContext, invitationId: string, meta: RequestMeta): Promise<void> {
    const result = await this.prisma.client.$transaction(async (tx) => {
      const r = await tx.invitation.updateMany({ where: { id: invitationId, organizationId: org.organizationId, status: 'PENDING' }, data: { status: 'REVOKED' } });
      if (r.count) await this.audit.record(tx, { action: 'member.invitation_revoked', actorUserId: auth.userId, organizationId: org.organizationId, targetType: 'invitation', targetId: invitationId, ipAddress: meta.ip, requestId: meta.requestId });
      return r.count;
    });
    if (!result) throw Errors.notFound('Invitation');
  }

  /** The signed-in user's email must match the invited email: a leaked link alone is not enough. */
  async acceptInvitation(auth: AuthContext, token: string, meta: RequestMeta): Promise<{ organizationId: string }> {
    const inv = await this.prisma.client.invitation.findUnique({ where: { tokenHash: sha256(token) } });
    if (!inv || inv.status !== 'PENDING' || inv.expiresAt < new Date()) throw Errors.notFound('Invitation');
    if (inv.email !== auth.email.toLowerCase()) throw Errors.forbidden('This invitation was sent to a different email address');
    await this.prisma.client.$transaction(async (tx) => {
      const claimed = await tx.invitation.updateMany({ where: { id: inv.id, status: 'PENDING' }, data: { status: 'ACCEPTED', acceptedAt: new Date() } });
      if (claimed.count !== 1) throw Errors.notFound('Invitation');
      await tx.organizationMember.upsert({
        where: { organizationId_userId: { organizationId: inv.organizationId, userId: auth.userId } },
        create: { organizationId: inv.organizationId, userId: auth.userId, roleId: inv.roleId },
        update: {},
      });
      await this.audit.record(tx, { action: 'member.joined', actorUserId: auth.userId, organizationId: inv.organizationId, targetType: 'invitation', targetId: inv.id, ipAddress: meta.ip, requestId: meta.requestId });
    });
    return { organizationId: inv.organizationId };
  }

  async listRoles(orgId: string) {
    return this.prisma.client.role.findMany({
      where: { scope: 'ORGANIZATION', OR: [{ organizationId: null }, { organizationId: orgId }] },
      orderBy: { rank: 'desc' },
      select: { id: true, key: true, name: true, rank: true, isSystem: true, permissions: { select: { permission: { select: { key: true } } } } },
    }).then((roles) => roles.map(({ permissions, ...r }) => ({ ...r, permissions: permissions.map((p) => p.permission.key) })));
  }

  async listAuditLogs(orgId: string, cursor: string | undefined, limit: number): Promise<{ data: AuditLogView[]; meta: { nextCursor: string | null } }> {
    const rows = await this.prisma.client.auditLog.findMany({
      where: { organizationId: orgId },
      orderBy: { sequence: 'desc' },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { actor: { select: { email: true } } },
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map((r) => ({
        id: r.id, occurredAt: r.occurredAt.toISOString(), action: r.action, actorUserId: r.actorUserId, actorEmail: r.actor?.email ?? null,
        organizationId: r.organizationId, targetType: r.targetType, targetId: r.targetId, ipAddress: r.ipAddress, metadata: r.metadata, hash: r.hash,
      })),
      meta: { nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null },
    };
  }
}
