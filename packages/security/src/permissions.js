/**
 * Permission catalog. Browser-safe: contains only names, never secrets.
 * The backend is the only place permissions are *enforced*; the frontend may
 * use these names to decide what to render, nothing more.
 */
export const ORG_PERMISSIONS = [
    'org.read',
    'org.update',
    'org.delete',
    'members.read',
    'members.invite',
    'members.update_role',
    'members.remove',
    'roles.manage',
    'billing.manage',
    'org_audit.read',
    'verification.submit',
    'documents.read',
    'documents.write',
    'catalog.read',
    'catalog.write',
    'facilities.write',
    'rfq.read',
    'rfq.write',
    'quote.read',
    'quote.write',
    'po.read',
    'po.write',
    'messages.read',
    'messages.write',
];
export const PLATFORM_PERMISSIONS = [
    'platform.orgs.read',
    'platform.orgs.suspend',
    'platform.users.read',
    'platform.users.suspend',
    'platform.verification.review',
    'platform.moderation.manage',
    'platform.disputes.manage',
    'platform.fraud.read',
    'platform.support.read',
    'platform.compliance.manage',
    'platform.audit.read',
    'platform.flags.manage',
    'platform.trade_policy.manage',
    'platform.categories.manage',
    'platform.admins.manage',
];
/** System organization roles. Organizations can also define custom roles. */
export const ORG_ROLE_KEYS = ['owner', 'admin', 'procurement_manager', 'sales_manager', 'member', 'viewer'];
/** Platform (staff) roles, held by TradeBridge employees, never by customers. */
export const PLATFORM_ROLE_KEYS = [
    'super_admin',
    'admin',
    'verification_officer',
    'compliance_officer',
    'support_officer',
];
const read = ['org.read', 'members.read', 'catalog.read', 'rfq.read', 'quote.read', 'po.read', 'documents.read'];
export const ORG_ROLE_PERMISSIONS = {
    owner: ORG_PERMISSIONS,
    admin: ORG_PERMISSIONS.filter((p) => p !== 'org.delete' && p !== 'billing.manage'),
    procurement_manager: [...read, 'rfq.write', 'po.write', 'messages.read', 'messages.write', 'documents.write'],
    sales_manager: [...read, 'catalog.write', 'facilities.write', 'quote.write', 'messages.read', 'messages.write', 'documents.write'],
    member: [...read, 'messages.read', 'messages.write'],
    viewer: read,
};
export const PLATFORM_ROLE_PERMISSIONS = {
    super_admin: PLATFORM_PERMISSIONS,
    admin: PLATFORM_PERMISSIONS.filter((p) => p !== 'platform.admins.manage'),
    verification_officer: ['platform.orgs.read', 'platform.verification.review', 'platform.fraud.read'],
    compliance_officer: ['platform.orgs.read', 'platform.compliance.manage', 'platform.audit.read', 'platform.fraud.read', 'platform.trade_policy.manage'],
    support_officer: ['platform.orgs.read', 'platform.users.read', 'platform.support.read'],
};
/** Roles an inviter may grant: you can never grant a role more powerful than your own. */
export const ORG_ROLE_RANK = {
    owner: 100,
    admin: 80,
    procurement_manager: 50,
    sales_manager: 50,
    member: 20,
    viewer: 10,
};
export function hasAll(granted, required) {
    return required.every((p) => granted.has(p));
}
/**
 * Platform actions that require a fresh authentication (step-up) before they run.
 * Enforced by the API's ReauthGuard.
 */
export const REAUTH_REQUIRED = [
    'platform.orgs.suspend',
    'platform.users.suspend',
    'platform.admins.manage',
    'platform.flags.manage',
];
//# sourceMappingURL=permissions.js.map