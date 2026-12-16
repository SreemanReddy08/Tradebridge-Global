'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Building2, LayoutGrid, LogOut, ScrollText } from 'lucide-react';
import type { SessionUser } from '@tradebridge/types';
import { Badge } from '@tradebridge/ui/components/badge';
import { Logo } from '@tradebridge/ui/components/logo';
import { api, ApiError } from '@tradebridge/ui/lib/api-client';
import { cn } from '@tradebridge/ui/lib/cn';

const NAV = [
  { href: '/', label: 'Overview', icon: LayoutGrid, perm: 'platform.orgs.read' },
  { href: '/organizations', label: 'Organisations', icon: Building2, perm: 'platform.orgs.read' },
  { href: '/audit', label: 'Audit log', icon: ScrollText, perm: 'platform.audit.read' },
];

export function useStaff() {
  return useQuery({ queryKey: ['me'], queryFn: () => api<SessionUser>('/auth/me') });
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const me = useStaff();
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) router.replace('/login');
  }, [me.error, router]);

  if (me.isLoading) return <div className="p-10"><div className="skeleton h-40" /></div>;
  if (me.data && me.data.platformPermissions.length === 0) {
    return (
      <main className="grid min-h-dvh place-items-center p-10 text-center">
        <div><h1 className="text-2xl font-semibold">No administrative access</h1><p className="mt-2 text-muted-foreground">This account does not hold a TradeBridge staff role.</p></div>
      </main>
    );
  }
  const perms = new Set(me.data?.platformPermissions);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[232px_1fr]">
      <aside className="border-r border-border bg-[var(--color-navy-950)] text-white">
        <div className="flex h-16 items-center gap-2 px-5"><Logo withWordmark={false} /><span className="text-sm font-semibold">Admin</span></div>
        <nav aria-label="Admin" className="flex flex-col gap-0.5 px-3">
          {NAV.filter((n) => perms.has(n.perm)).map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} className={cn('flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm transition', pathname === href ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white')}>
              <Icon className="size-4" aria-hidden />{label}
            </Link>
          ))}
        </nav>
        <div className="mt-8 border-t border-white/10 p-4 text-sm">
          <p className="truncate">{me.data?.email}</p>
          <div className="mt-2 flex flex-wrap gap-1">{me.data?.platformRoles.map((r) => <Badge key={r} className="bg-white/10 text-white ring-white/15">{r.replace('_', ' ')}</Badge>)}</div>
          <button className="mt-4 flex items-center gap-1.5 text-xs text-white/70 hover:text-white" onClick={async () => { await api('/auth/logout', { method: 'POST' }).catch(() => undefined); qc.clear(); router.replace('/login'); }}>
            <LogOut className="size-3.5" />Sign out
          </button>
        </div>
      </aside>
      <main id="main" className="mx-auto w-full max-w-6xl px-6 py-10">{children}</main>
    </div>
  );
}
