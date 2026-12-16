'use client';
import { useQuery } from '@tanstack/react-query';
import type { OrganizationSummary, SessionUser } from '@tradebridge/types';
import { api } from './api';
import { useWorkspace } from './store';

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api<SessionUser>('/auth/me'), retry: false });
export const useOrgs = () => useQuery({ queryKey: ['orgs'], queryFn: () => api<OrganizationSummary[]>('/organizations'), retry: false });

export function useActiveOrg(): OrganizationSummary | undefined {
  const { data } = useOrgs();
  const activeId = useWorkspace((s) => s.activeOrgId);
  return data?.find((o) => o.id === activeId) ?? data?.[0];
}
