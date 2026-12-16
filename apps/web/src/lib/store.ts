'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Lightweight client UI state only. Server data lives in TanStack Query. */
export const useWorkspace = create<{ activeOrgId: string | null; setActiveOrg: (id: string) => void }>()(
  persist((set) => ({ activeOrgId: null, setActiveOrg: (id) => set({ activeOrgId: id }) }), { name: 'tb-workspace' }),
);
