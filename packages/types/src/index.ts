/** Shared, browser-safe API contract types. No runtime secrets or server code. */

export interface ApiSuccess<T> {
  data: T;
  meta?: { nextCursor?: string | null; requestId?: string };
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export const ORGANIZATION_CAPABILITIES = ['BUYER', 'SELLER'] as const;
export type OrganizationCapability = (typeof ORGANIZATION_CAPABILITIES)[number];

export const BUSINESS_TYPES = [
  'INTERNATIONAL_BUYER',
  'MANUFACTURER',
  'EXPORTER',
  'WHOLESALER',
  'TRADER',
  'SERVICE_PROVIDER',
] as const;
export type BusinessType = (typeof BUSINESS_TYPES)[number];

export const COMPANY_SIZES = ['SOLO', 'MICRO', 'SMALL', 'MEDIUM', 'LARGE', 'ENTERPRISE'] as const;
export type CompanySize = (typeof COMPANY_SIZES)[number];

export type VerificationStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED' | 'SUSPENDED';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  mfaEnabled: boolean;
  platformRoles: string[];
  platformPermissions: string[];
}

export interface OrganizationSummary {
  id: string;
  slug: string;
  legalName: string;
  displayName: string;
  countryCode: string;
  capabilities: OrganizationCapability[];
  businessTypes: BusinessType[];
  verificationStatus: VerificationStatus;
  status: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
  role: { key: string; name: string };
  permissions: string[];
}

export interface MemberView {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  role: { id: string; key: string; name: string };
  status: 'ACTIVE' | 'SUSPENDED';
  joinedAt: string;
}

export interface InvitationView {
  id: string;
  email: string;
  role: { key: string; name: string };
  expiresAt: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
}

export interface AuditLogView {
  id: string;
  occurredAt: string;
  action: string;
  actorUserId: string | null;
  actorEmail: string | null;
  organizationId: string | null;
  targetType: string | null;
  targetId: string | null;
  ipAddress: string | null;
  metadata: unknown;
  hash: string;
}

export type LoginResult =
  | { status: 'AUTHENTICATED'; user: SessionUser }
  | { status: 'MFA_REQUIRED'; mfaTicket: string };
