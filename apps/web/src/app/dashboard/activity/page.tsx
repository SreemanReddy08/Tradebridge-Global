'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { AuditLogView } from '@tradebridge/types';
import { Button } from '@tradebridge/ui/components/button';
import { Card } from '@tradebridge/ui/components/card';
import { PageHeader } from '@/components/dashboard/shell';
import { actionLabel } from '@/lib/labels';
import { useActiveOrg } from '@/lib/queries';

export default function ActivityPage() {
  const org = useActiveOrg();
  const allowed = org?.permissions.includes('org_audit.read');
  const q = useInfiniteQuery({
    queryKey: ['audit', org?.id, 'all'],
    enabled: !!org && !!allowed,
    initialPageParam: '' as string,
    // Uses the raw envelope to read the cursor in meta.
    queryFn: async ({ pageParam }) => {
      const res = await fetch(`/api/v1/organizations/${org!.id}/audit-logs?limit=25${pageParam ? `&cursor=${pageParam}` : ''}`, { credentials: 'same-origin' });
      if (!res.ok) throw new Error('Failed to load activity');
      return (await res.json()) as { data: AuditLogView[]; meta: { nextCursor: string | null } };
    },
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
  if (!allowed) return <PageHeader title="Activity" description="Your role does not include access to the activity log." />;
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <>
      <PageHeader title="Activity" description="A tamper-evident record of security-relevant actions in your organisation." />
      <Card data-enter className="mt-8 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-5 py-3 font-medium">Event</th><th className="px-5 py-3 font-medium">By</th><th className="px-5 py-3 font-medium">When</th><th className="px-5 py-3 font-medium">Integrity hash</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((l) => (
              <tr key={l.id}>
                <td className="px-5 py-3">{actionLabel(l.action)}</td>
                <td className="px-5 py-3 text-muted-foreground">{l.actorEmail ?? 'system'}</td>
                <td className="px-5 py-3 text-muted-foreground"><time dateTime={l.occurredAt}>{new Date(l.occurredAt).toLocaleString()}</time></td>
                <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{l.hash.slice(0, 12)}…</td>
              </tr>
            ))}
            {q.isLoading && <tr><td colSpan={4} className="p-5"><div className="skeleton h-24" /></td></tr>}
          </tbody>
        </table>
      </Card>
      {q.hasNextPage && <Button className="mt-4" variant="secondary" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>Load more</Button>}
    </>
  );
}
