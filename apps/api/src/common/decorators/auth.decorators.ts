import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { OrgPermission, PlatformPermission } from '@tradebridge/security';
import type { AppRequest, AuthContext, OrgContext } from '../request.js';

export const IS_PUBLIC = 'tb:isPublic';
export const ORG_PERMISSIONS_KEY = 'tb:orgPermissions';
export const PLATFORM_PERMISSIONS_KEY = 'tb:platformPermissions';
export const REQUIRE_REAUTH = 'tb:requireReauth';
export const SKIP_CSRF = 'tb:skipCsrf';

/** Route needs no session. Everything else is authenticated by default (deny by default). */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Route acts inside the organization named by the :orgId param and needs these permissions. */
export const RequireOrgPermissions = (...p: OrgPermission[]) => SetMetadata(ORG_PERMISSIONS_KEY, p);
export const RequirePlatformPermissions = (...p: PlatformPermission[]) => SetMetadata(PLATFORM_PERMISSIONS_KEY, p);
/** Sensitive action: the session must have re-entered credentials recently. */
export const RequireReauth = () => SetMetadata(REQUIRE_REAUTH, true);
/** Only for signed machine-to-machine endpoints (e.g. payment webhooks). */
export const SkipCsrf = () => SetMetadata(SKIP_CSRF, true);

export const CurrentAuth = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthContext => {
  const req = ctx.switchToHttp().getRequest<AppRequest>();
  if (!req.auth) throw new Error('CurrentAuth used on a public route');
  return req.auth;
});

export const CurrentOrg = createParamDecorator((_: unknown, ctx: ExecutionContext): OrgContext => {
  const req = ctx.switchToHttp().getRequest<AppRequest>();
  if (!req.org) throw new Error('CurrentOrg used without RequireOrgPermissions');
  return req.org;
});

export const Req = createParamDecorator((_: unknown, ctx: ExecutionContext): AppRequest => ctx.switchToHttp().getRequest<AppRequest>());
