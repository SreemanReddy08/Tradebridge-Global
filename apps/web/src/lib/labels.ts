export const ACTION_LABELS: Record<string, string> = {
  'user.registered': 'Account created',
  'organization.created': 'Organisation created',
  'organization.updated': 'Organisation profile updated',
  'member.invited': 'Team member invited',
  'member.invitation_revoked': 'Invitation revoked',
  'member.joined': 'Team member joined',
  'member.role_changed': 'Member role changed',
  'member.removed': 'Member removed',
  'admin.organization_suspended': 'Organisation suspended by TradeBridge',
  'admin.organization_reinstated': 'Organisation reinstated by TradeBridge',
};
export const actionLabel = (a: string) => ACTION_LABELS[a] ?? a;

export const VERIFICATION_LABEL: Record<string, { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' }> = {
  UNVERIFIED: { label: 'Not verified', tone: 'neutral' },
  PENDING: { label: 'Verification in review', tone: 'warning' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  REJECTED: { label: 'Verification rejected', tone: 'danger' },
  EXPIRED: { label: 'Verification expired', tone: 'warning' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
};
