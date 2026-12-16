'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Activity, LayoutGrid, LogOut, ShieldCheck, Users } from 'lucide-react';
import { Logo } from '@tradebridge/ui/components/logo';
import { cn } from '@tradebridge/ui/lib/cn';
import { registerGsap, prefersReducedMotion, useGSAP } from '@tradebridge/ui/lib/motion';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { api, ApiError } from '@/lib/api';
import { useActiveOrg, useMe, useOrgs } from '@/lib/queries';
import { useWorkspace } from '@/lib/store';

const NAV = [
  { href: '/dashboard', label: 'Overview', icon: LayoutGrid },
  { href: '/dashboard/team', label: 'Team', icon: Users },
  { href: '/dashboard/activity', label: 'Activity', icon: Activity },
  { href: '/dashboard/security', label: 'Security', icon: ShieldCheck },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const orgs = useOrgs();
  const active = useActiveOrg();
  const setActive = useWorkspace((s) => s.setActiveOrg);
  const main = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [me.error, pathname, router]);

  // Dashboard entrance transition on each route change.
  useGSAP(
    () => {
      const gsap = registerGsap();
      if (prefersReducedMotion()) return;
      gsap.from('[data-enter]', { y: 14, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'expo.out' });
    },
    { scope: main, dependencies: [pathname, me.isSuccess] },
  );

  const signOut = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
    qc.clear();
    router.replace('/login');
  };

  return (
    <div className="grid min-h-dvh lg:grid-cols-[248px_1fr]">
      <aside className="hidden border-r border-border bg-card/50 lg:flex lg:flex-col">
        <div className="flex h-16 items-center px-5"><Link href="/"><Logo /></Link></div>
        <div className="px-3">
          <label htmlFor="org-switch" className="px-2 text-xs font-medium text-muted-foreground">Organisation</label>
          <select id="org-switch" value={active?.id ?? ''} onChange={(e) => setActive(e.target.value)} className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-card px-3 text-sm">
            {orgs.data?.map((o) => <option key={o.id} value={o.id}>{o.displayName}</option>)}
          </select>
        </div>
        <nav aria-label="Dashboard" className="mt-6 flex flex-col gap-0.5 px-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const on = pathname === href;
            return (
              <Link key={href} href={href} aria-current={on ? 'page' : undefined} className={cn('flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm transition', on ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground')}>
                <Icon className="size-4" aria-hidden />{label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto border-t border-border p-4">
          <p className="truncate text-sm font-medium">{me.data?.fullName ?? '…'}</p>
          <p className="truncate text-xs text-muted-foreground">{me.data?.email}</p>
          <div className="mt-3 flex items-center justify-between">
            <ThemeToggle />
            <button onClick={signOut} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-muted hover:text-foreground"><LogOut className="size-3.5" />Sign out</button>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-border px-5 lg:hidden">
          <Link href="/"><Logo withWordmark={false} /></Link>
          <nav aria-label="Dashboard mobile" className="flex gap-1">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} aria-label={label} className={cn('grid size-9 place-items-center rounded-full', pathname === href ? 'bg-muted' : '')}><Icon className="size-4" /></Link>
            ))}
            <button onClick={signOut} aria-label="Sign out" className="grid size-9 place-items-center rounded-full"><LogOut className="size-4" /></button>
          </nav>
        </header>
        <main id="main" ref={main} className="mx-auto max-w-6xl px-5 py-8 md:px-10 md:py-10">
          {me.isLoading || orgs.isLoading ? (
            <div className="grid gap-4"><div className="skeleton h-10 w-64" /><div className="skeleton h-40" /><div className="skeleton h-64" /></div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div data-enter className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] md:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
