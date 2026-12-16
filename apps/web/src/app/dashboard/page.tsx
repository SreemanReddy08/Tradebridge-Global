'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ArrowRight, Building2, Globe2, ShieldCheck, Users } from 'lucide-react';
import type { AuditLogView, MemberView } from '@tradebridge/types';
import { Badge } from '@tradebridge/ui/components/badge';
import { Button } from '@tradebridge/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@tradebridge/ui/components/card';
import { ActivityChart } from '@/components/dashboard/activity-chart';
import { PageHeader } from '@/components/dashboard/shell';
import { api } from '@/lib/api';
import { actionLabel, VERIFICATION_LABEL } from '@/lib/labels';
import { useActiveOrg, useMe } from '@/lib/queries';

function Welcome() {
  const welcome = useSearchParams().get('welcome');
  if (!welcome) return null;
  return (
    <div data-enter className="mt-6 rounded-[var(--radius-lg)] border border-accent/25 bg-accent/5 px-5 py-4 text-sm">
      Your organisation is ready. Next: invite your team and turn on two-step verification.
    </div>
  );
}

export default function OverviewPage() {
  const me = useMe();
  const org = useActiveOrg();
  const can = (p: string) => org?.permissions.includes(p) ?? false;
  const members = useQuery({ queryKey: ['members', org?.id], enabled: !!org && can('members.read'), queryFn: () => api<MemberView[]>(`/organizations/${org!.id}/members`) });
  const logs = useQuery({
    queryKey: ['audit', org?.id, 'overview'],
    enabled: !!org && can('org_audit.read'),
    queryFn: () => api<AuditLogView[]>(`/organizations/${org!.id}/audit-logs?limit=100`),
  });
  if (!org) return <p>No organisation found.</p>;
  if (org.status !== 'ACTIVE') {
    return (
      <div data-enter role="alert" className="rounded-[var(--radius-xl)] border border-[var(--color-danger-500)]/30 bg-[var(--color-danger-500)]/5 p-8">
        <h1 className="text-xl font-semibold">{org.displayName} is suspended</h1>
        <p className="mt-2 text-muted-foreground">Access to this organisation&apos;s workspace is paused while TradeBridge reviews it. Contact support to appeal.</p>
      </div>
    );
  }
  const v = VERIFICATION_LABEL[org.verificationStatus] ?? VERIFICATION_LABEL.UNVERIFIED!;

  return (
    <>
      <PageHeader title={`Good to see you, ${me.data?.fullName.split(' ')[0] ?? ''}`} description={`${org.displayName} · ${org.role.name}`} />
      <Suspense><Welcome /></Suspense>

      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card data-enter><CardContent>
          <Building2 className="size-4 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">Organisation type</p>
          <div className="mt-2 flex gap-1.5">{org.capabilities.map((c) => <Badge key={c} tone="accent">{c === 'BUYER' ? 'Buyer' : 'Seller'}</Badge>)}</div>
        </CardContent></Card>
        <Card data-enter><CardContent>
          <ShieldCheck className="size-4 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">Verification</p>
          <div className="mt-2"><Badge tone={v.tone}>{v.label}</Badge></div>
        </CardContent></Card>
        <Card data-enter><CardContent>
          <Users className="size-4 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">Team members</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{members.data?.length ?? '—'}</p>
        </CardContent></Card>
        <Card data-enter><CardContent>
          <Globe2 className="size-4 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">Registered in</p>
          <p className="mt-1 text-2xl font-semibold">{org.countryCode}</p>
        </CardContent></Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card data-enter>
          <CardHeader>
            <CardTitle>Workspace activity</CardTitle>
            <CardDescription>Recorded events in the last 14 days, from your organisation&apos;s audit log.</CardDescription>
          </CardHeader>
          <CardContent>
            {can('org_audit.read') ? (logs.data ? <ActivityChart logs={logs.data} /> : <div className="skeleton h-56" />) : <p className="text-sm text-muted-foreground">Your role does not include access to the activity log.</p>}
          </CardContent>
        </Card>
        <Card data-enter>
          <CardHeader><CardTitle>Get set up</CardTitle><CardDescription>Recommended next steps</CardDescription></CardHeader>
          <CardContent className="grid gap-2">
            {[
              { done: (members.data?.length ?? 0) > 1, label: 'Invite your team', href: '/dashboard/team', show: can('members.invite') },
              { done: !!me.data?.mfaEnabled, label: 'Turn on two-step verification', href: '/dashboard/security', show: true },
              { done: false, label: 'Search the marketplace', href: '/search', show: true },
            ].filter((s) => s.show).map((s) => (
              <Link key={s.label} href={s.href} className="flex items-center justify-between rounded-[var(--radius-md)] border border-border px-4 py-3 text-sm transition hover:bg-muted">
                <span className="flex items-center gap-3">
                  <span className={`size-2 rounded-full ${s.done ? 'bg-[var(--color-success-500)]' : 'bg-graphite-300'}`} aria-hidden />
                  {s.label}{s.done && <span className="sr-only"> (done)</span>}
                </span>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>
            ))}
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Business verification, product catalogues and RFQs arrive in the next release (Phase 2).</p>
          </CardContent>
        </Card>
      </div>

      {can('org_audit.read') && (
        <Card data-enter className="mt-6">
          <CardHeader className="flex-row items-center justify-between">
            <div><CardTitle>Recent activity</CardTitle></div>
            <Button asChild variant="ghost" size="sm"><Link href="/dashboard/activity">View all</Link></Button>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {logs.data?.slice(0, 6).map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <span>{actionLabel(l.action)}<span className="text-muted-foreground"> · {l.actorEmail ?? 'system'}</span></span>
                  <time className="shrink-0 text-xs text-muted-foreground" dateTime={l.occurredAt}>{new Date(l.occurredAt).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}
