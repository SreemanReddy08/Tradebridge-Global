'use client';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@tradebridge/ui/components/card';
import { api } from '@tradebridge/ui/lib/api-client';
import { AdminShell } from '@/components/shell';

interface Row { id: string; sequence: string; occurredAt: string; action: string; actorEmail: string | null; organizationId: string | null; targetType: string | null; targetId: string | null; ipAddress: string | null; metadata: unknown; hash: string }

export default function AuditPage() {
  return <AdminShell><Inner /></AdminShell>;
}

function Inner() {
  const logs = useQuery({ queryKey: ['admin-audit'], queryFn: () => api<Row[]>('/admin/audit-logs?limit=100') });
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Audit log</h1>
      <p className="mt-1 text-sm text-muted-foreground">Append-only and hash-chained. Sensitive values are redacted before storage.</p>
      <Card className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-4 py-3 font-medium">#</th><th className="px-4 py-3 font-medium">Action</th><th className="px-4 py-3 font-medium">Actor</th><th className="px-4 py-3 font-medium">Target</th><th className="px-4 py-3 font-medium">IP</th><th className="px-4 py-3 font-medium">Time</th><th className="px-4 py-3 font-medium">Hash</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {logs.data?.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{l.sequence}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{l.action}</td>
                <td className="px-4 py-2.5">{l.actorEmail ?? 'system'}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">{l.targetType ? `${l.targetType}:${l.targetId?.slice(0, 8)}` : '—'}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">{l.ipAddress ?? '—'}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground"><time dateTime={l.occurredAt}>{new Date(l.occurredAt).toLocaleString()}</time></td>
                <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{l.hash.slice(0, 10)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
