import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  acceptInvitationSchema, createOrganizationSchema, cursorQuerySchema, inviteMemberSchema, updateMemberRoleSchema, updateOrganizationSchema,
} from '@tradebridge/validation';
import type { z } from 'zod';
import { CurrentAuth, CurrentOrg, Req, RequireOrgPermissions } from '../../common/decorators/auth.decorators.js';
import { ZodPipe } from '../../common/pipes/zod.pipe.js';
import type { AppRequest, AuthContext, OrgContext } from '../../common/request.js';
import { metaOf } from '../auth/auth.controller.js';
import { OrganizationsService } from './organizations.service.js';

@ApiTags('organizations')
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Get()
  listMine(@CurrentAuth() auth: AuthContext) {
    return this.orgs.listMine(auth.userId);
  }

  @Post()
  create(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(createOrganizationSchema)) body: z.infer<typeof createOrganizationSchema>, @Req() req: AppRequest) {
    return this.orgs.create(auth, body, metaOf(req));
  }

  @Get(':orgId')
  @RequireOrgPermissions('org.read')
  get(@CurrentOrg() org: OrgContext) {
    return this.orgs.get(org.organizationId);
  }

  @Patch(':orgId')
  @RequireOrgPermissions('org.update')
  update(@CurrentAuth() auth: AuthContext, @CurrentOrg() org: OrgContext, @Body(new ZodPipe(updateOrganizationSchema)) body: z.infer<typeof updateOrganizationSchema>, @Req() req: AppRequest) {
    return this.orgs.update(auth, org, body, metaOf(req));
  }

  @Get(':orgId/members')
  @RequireOrgPermissions('members.read')
  members(@CurrentOrg() org: OrgContext) {
    return this.orgs.listMembers(org.organizationId);
  }

  @Patch(':orgId/members/:memberId')
  @RequireOrgPermissions('members.update_role')
  updateMember(
    @CurrentAuth() auth: AuthContext,
    @CurrentOrg() org: OrgContext,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Body(new ZodPipe(updateMemberRoleSchema)) body: { roleKey: string },
    @Req() req: AppRequest,
  ) {
    return this.orgs.updateMemberRole(auth, org, memberId, body.roleKey, metaOf(req));
  }

  @Delete(':orgId/members/:memberId')
  @HttpCode(204)
  @RequireOrgPermissions('members.remove')
  async removeMember(@CurrentAuth() auth: AuthContext, @CurrentOrg() org: OrgContext, @Param('memberId', new ParseUUIDPipe()) memberId: string, @Req() req: AppRequest) {
    await this.orgs.removeMember(auth, org, memberId, metaOf(req));
  }

  @Get(':orgId/roles')
  @RequireOrgPermissions('members.read')
  roles(@CurrentOrg() org: OrgContext) {
    return this.orgs.listRoles(org.organizationId);
  }

  @Get(':orgId/invitations')
  @RequireOrgPermissions('members.read')
  invitations(@CurrentOrg() org: OrgContext) {
    return this.orgs.listInvitations(org.organizationId);
  }

  @Post(':orgId/invitations')
  @RequireOrgPermissions('members.invite')
  invite(@CurrentAuth() auth: AuthContext, @CurrentOrg() org: OrgContext, @Body(new ZodPipe(inviteMemberSchema)) body: z.infer<typeof inviteMemberSchema>, @Req() req: AppRequest) {
    return this.orgs.invite(auth, org, body.email, body.roleKey, metaOf(req));
  }

  @Delete(':orgId/invitations/:invitationId')
  @HttpCode(204)
  @RequireOrgPermissions('members.invite')
  async revoke(@CurrentAuth() auth: AuthContext, @CurrentOrg() org: OrgContext, @Param('invitationId', new ParseUUIDPipe()) id: string, @Req() req: AppRequest) {
    await this.orgs.revokeInvitation(auth, org, id, metaOf(req));
  }

  @Get(':orgId/audit-logs')
  @RequireOrgPermissions('org_audit.read')
  audit(@CurrentOrg() org: OrgContext, @Query(new ZodPipe(cursorQuerySchema)) q: z.infer<typeof cursorQuerySchema>) {
    return this.orgs.listAuditLogs(org.organizationId, q.cursor, q.limit);
  }
}

@ApiTags('organizations')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly orgs: OrganizationsService) {}

  @Post('accept')
  @HttpCode(200)
  accept(@CurrentAuth() auth: AuthContext, @Body(new ZodPipe(acceptInvitationSchema)) body: { token: string }, @Req() req: AppRequest) {
    return this.orgs.acceptInvitation(auth, body.token, metaOf(req));
  }
}
