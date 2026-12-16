/**
 * Permission catalog. Browser-safe: contains only names, never secrets.
 * The backend is the only place permissions are *enforced*; the frontend may
 * use these names to decide what to render, nothing more.
 */
export declare const ORG_PERMISSIONS: readonly ["org.read", "org.update", "org.delete", "members.read", "members.invite", "members.update_role", "members.remove", "roles.manage", "billing.manage", "org_audit.read", "verification.submit", "documents.read", "documents.write", "catalog.read", "catalog.write", "facilities.write", "rfq.read", "rfq.write", "quote.read", "quote.write", "po.read", "po.write", "messages.read", "messages.write"];
export declare const PLATFORM_PERMISSIONS: readonly ["platform.orgs.read", "platform.orgs.suspend", "platform.users.read", "platform.users.suspend", "platform.verification.review", "platform.moderation.manage", "platform.disputes.manage", "platform.fraud.read", "platform.support.read", "platform.compliance.manage", "platform.audit.read", "platform.flags.manage", "platform.trade_policy.manage", "platform.categories.manage", "platform.admins.manage"];
export type OrgPermission = (typeof ORG_PERMISSIONS)[number];
export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];
export type Permission = OrgPermission | PlatformPermission;
/** System organization roles. Organizations can also define custom roles. */
export declare const ORG_ROLE_KEYS: readonly ["owner", "admin", "procurement_manager", "sales_manager", "member", "viewer"];
export type OrgRoleKey = (typeof ORG_ROLE_KEYS)[number];
/** Platform (staff) roles, held by TradeBridge employees, never by customers. */
export declare const PLATFORM_ROLE_KEYS: readonly ["super_admin", "admin", "verification_officer", "compliance_officer", "support_officer"];
export type PlatformRoleKey = (typeof PLATFORM_ROLE_KEYS)[number];
export declare const ORG_ROLE_PERMISSIONS: Record<OrgRoleKey, readonly OrgPermission[]>;
export declare const PLATFORM_ROLE_PERMISSIONS: Record<PlatformRoleKey, readonly PlatformPermission[]>;
/** Roles an inviter may grant: you can never grant a role more powerful than your own. */
export declare const ORG_ROLE_RANK: Record<OrgRoleKey, number>;
export declare function hasAll(granted: ReadonlySet<string>, required: readonly string[]): boolean;
/**
 * Platform actions that require a fresh authentication (step-up) before they run.
 * Enforced by the API's ReauthGuard.
 */
export declare const REAUTH_REQUIRED: readonly PlatformPermission[];
