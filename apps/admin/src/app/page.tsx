'use client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@tradebridge/ui/components/card';
import { api } from '@tradebridge/ui/lib/api-client';
import { AdminShell } from '@/components/shell';

export default function Overview() {
  return (
    <AdminShell>
      <OverviewInner />
    </AdminShell>
  );
}

function OverviewInner() {
  const q = useQuery({ queryKey: ['overview'], queryFn: () => api<{ organizations: number; users: number; pendingVerifications: number; suspendedOrganizations: number }>('/admin/overview') });
  const verify = useQuery({ queryKey: ['verify'], queryFn: () => api<{ valid: boolean; checked: number }>('/admin/audit-logs/verify') });
  const tiles = [
    ['Organisations', q.data?.organizations],
    ['Users', q.data?.users],
    ['Verifications awaiting review', q.data?.pendingVerifications],
    ['Suspended organisations', q.data?.suspendedOrganizations],
  ] as const;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Platform overview</h1>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, v]) => (
          <Card key={label}><CardContent><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{v ?? '—'}</p></CardContent></Card>
        ))}
      </div>
      <Card className="mt-6"><CardContent>
        <p className="text-sm text-muted-foreground">Audit trail integrity</p>
        <p className="mt-2 font-medium">{verify.data ? (verify.data.valid ? `Hash chain intact across ${verify.data.checked} entries` : 'Hash chain verification FAILED: investigate immediately') : verify.isError ? 'You do not have access to audit verification.' : 'Checking…'}</p>
      </CardContent></Card>
    </>
  );
}
