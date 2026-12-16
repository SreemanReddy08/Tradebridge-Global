'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Badge } from '@tradebridge/ui/components/badge';
import { Button } from '@tradebridge/ui/components/button';
import { Card } from '@tradebridge/ui/components/card';
import { Dialog, DialogContent } from '@tradebridge/ui/components/dialog';
import { Field, Input } from '@tradebridge/ui/components/input';
import { api, ApiError } from '@tradebridge/ui/lib/api-client';
import { ReauthDialog } from '@/components/reauth-dialog';
import { AdminShell, useStaff } from '@/components/shell';

interface OrgRow { id: string; displayName: string; legalName: string; countryCode: string; capabilities: string[]; status: string; verificationStatus: string; createdAt: string; _count: { members: number } }
const features = tableFeatures({});
const col = createColumnHelper<typeof features, OrgRow>();
const EMPTY: OrgRow[] = [];

export default function OrganizationsPage() {
  return <AdminShell><Inner /></AdminShell>;
}

function Inner() {
  const qc = useQueryClient();
  const me = useStaff();
  const canSuspend = me.data?.platformPermissions.includes('platform.orgs.suspend');
  const orgs = useQuery({ queryKey: ['admin-orgs'], queryFn: () => api<OrgRow[]>('/admin/organizations?limit=100') });
  const [target, setTarget] = useState<{ org: OrgRow; action: 'suspend' | 'reinstate' } | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [reauth, setReauth] = useState(false);

  const act = useMutation({
    mutationFn: () => api(`/admin/organizations/${target!.org.id}/${target!.action}`, { method: 'POST', body: { reason } }),
    onSuccess: () => { setTarget(null); setReason(''); void qc.invalidateQueries({ queryKey: ['admin-orgs'] }); },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'REAUTH_REQUIRED') setReauth(true);
      else setError(e instanceof ApiError ? (e.code === 'VALIDATION_FAILED' ? 'Give a reason of at least 10 characters.' : e.message) : 'Action failed');
    },
  });

  const columns = useMemo(() => col.columns([
    col.accessor('displayName', { header: 'Organisation', cell: (c) => <div><p className="font-medium">{c.getValue()}</p><p className="text-xs text-muted-foreground">{c.row.original.legalName}</p></div> }),
    col.accessor('countryCode', { header: 'Country' }),
    col.accessor('capabilities', { header: 'Type', cell: (c) => c.getValue().map((x) => x.toLowerCase()).join(' + ') }),
    col.accessor((r) => r._count.members, { id: 'members', header: 'Members' }),
    col.accessor('verificationStatus', { header: 'Verification', cell: (c) => <Badge tone={c.getValue() === 'VERIFIED' ? 'success' : 'neutral'}>{c.getValue().toLowerCase()}</Badge> }),
    col.accessor('status', { header: 'Status', cell: (c) => <Badge tone={c.getValue() === 'ACTIVE' ? 'success' : 'danger'}>{c.getValue().toLowerCase()}</Badge> }),
    col.display({
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      cell: (c) => canSuspend ? (
        <Button size="sm" variant={c.row.original.status === 'ACTIVE' ? 'ghost' : 'secondary'} onClick={() => { setError(null); setTarget({ org: c.row.original, action: c.row.original.status === 'ACTIVE' ? 'suspend' : 'reinstate' }); }}>
          {c.row.original.status === 'ACTIVE' ? 'Suspend' : 'Reinstate'}
        </Button>
      ) : null,
    }),
  ]), [canSuspend]);
  const table = useTable({ features, columns, data: orgs.data ?? EMPTY });

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Organisations</h1>
      <Card className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
            {table.getHeaderGroups().map((hg) => <tr key={hg.id}>{hg.headers.map((h) => <th key={h.id} className="px-4 py-3 font-medium">{h.isPlaceholder ? null : <table.FlexRender header={h} />}</th>)}</tr>)}
          </thead>
          <tbody className="divide-y divide-border">
            {table.getRowModel().rows.map((r) => <tr key={r.id}>{r.getAllCells().map((c) => <td key={c.id} className="px-4 py-3"><table.FlexRender cell={c} /></td>)}</tr>)}
          </tbody>
        </table>
      </Card>

      <Dialog open={!!target} onOpenChange={(v) => !v && setTarget(null)}>
        <DialogContent title={`${target?.action === 'suspend' ? 'Suspend' : 'Reinstate'} ${target?.org.displayName ?? ''}`} description="Members lose (or regain) access immediately. The reason is stored in the audit log.">
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); act.mutate(); }}>
            {error && <p role="alert" className="text-sm text-[var(--color-danger-500)]">{error}</p>}
            <Field label="Reason" htmlFor="reason"><Input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Fraud report #… under investigation" /></Field>
            <Button type="submit" variant={target?.action === 'suspend' ? 'danger' : 'primary'} loading={act.isPending}>Confirm</Button>
          </form>
        </DialogContent>
      </Dialog>
      <ReauthDialog open={reauth} onOpenChange={setReauth} onConfirmed={() => act.mutate()} />
    </>
  );
}
