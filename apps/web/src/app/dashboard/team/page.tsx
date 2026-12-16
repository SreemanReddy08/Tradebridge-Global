'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { MailPlus, Trash2 } from 'lucide-react';
import type { InvitationView, MemberView } from '@tradebridge/types';
import { Badge } from '@tradebridge/ui/components/badge';
import { Button } from '@tradebridge/ui/components/button';
import { Card, CardContent, CardHeader, CardTitle } from '@tradebridge/ui/components/card';
import { Dialog, DialogContent, DialogTrigger } from '@tradebridge/ui/components/dialog';
import { Field, Input, Select } from '@tradebridge/ui/components/input';
import { FormError } from '@/components/auth/auth-shell';
import { PageHeader } from '@/components/dashboard/shell';
import { api, ApiError } from '@/lib/api';
import { useActiveOrg, useMe } from '@/lib/queries';

interface RoleView { id: string; key: string; name: string; rank: number }

export default function TeamPage() {
  const org = useActiveOrg();
  const me = useMe();
  const qc = useQueryClient();
  const can = (p: string) => org?.permissions.includes(p) ?? false;
  const members = useQuery({ queryKey: ['members', org?.id], enabled: !!org, queryFn: () => api<MemberView[]>(`/organizations/${org!.id}/members`) });
  const roles = useQuery({ queryKey: ['roles', org?.id], enabled: !!org, queryFn: () => api<RoleView[]>(`/organizations/${org!.id}/roles`) });
  const invites = useQuery({ queryKey: ['invites', org?.id], enabled: !!org, queryFn: () => api<InvitationView[]>(`/organizations/${org!.id}/invitations`) });
  const [error, setError] = useState<string | null>(null);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['members'] }), qc.invalidateQueries({ queryKey: ['invites'] }), qc.invalidateQueries({ queryKey: ['audit'] })]);
  const onErr = (e: unknown) => setError(e instanceof ApiError ? e.message : 'Action failed');

  const changeRole = useMutation({ mutationFn: ({ id, roleKey }: { id: string; roleKey: string }) => api(`/organizations/${org!.id}/members/${id}`, { method: 'PATCH', body: { roleKey } }), onSuccess: refresh, onError: onErr });
  const remove = useMutation({ mutationFn: (id: string) => api(`/organizations/${org!.id}/members/${id}`, { method: 'DELETE' }), onSuccess: refresh, onError: onErr });
  const revoke = useMutation({ mutationFn: (id: string) => api(`/organizations/${org!.id}/invitations/${id}`, { method: 'DELETE' }), onSuccess: refresh, onError: onErr });

  if (!org) return null;
  return (
    <>
      <PageHeader title="Team" description="Invite colleagues and decide what each person can do. Permissions are enforced by the server." actions={can('members.invite') ? <InviteDialog orgId={org.id} roles={roles.data ?? []} onDone={refresh} /> : null} />
      <div className="mt-6"><FormError message={error} /></div>
      <Card data-enter className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Organisation members</caption>
          <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="px-5 py-3 font-medium">Member</th><th className="px-5 py-3 font-medium">Role</th><th className="px-5 py-3 font-medium">Joined</th><th className="px-5 py-3"><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {members.data?.map((m) => {
              const self = m.userId === me.data?.id;
              return (
                <tr key={m.id}>
                  <td className="px-5 py-3"><p className="font-medium">{m.fullName}{self && <span className="text-muted-foreground"> (you)</span>}</p><p className="text-xs text-muted-foreground">{m.email}</p></td>
                  <td className="px-5 py-3">
                    {can('members.update_role') && !self ? (
                      <Select aria-label={`Role for ${m.fullName}`} value={m.role.key} className="h-9 w-48" onChange={(e) => { setError(null); changeRole.mutate({ id: m.id, roleKey: e.target.value }); }}>
                        {roles.data?.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
                      </Select>
                    ) : <Badge>{m.role.name}</Badge>}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{new Date(m.joinedAt).toLocaleDateString()}</td>
                  <td className="px-5 py-3 text-right">
                    {can('members.remove') && !self && (
                      <Button variant="ghost" size="icon" aria-label={`Remove ${m.fullName}`} onClick={() => { setError(null); if (confirm(`Remove ${m.fullName} from ${org.displayName}?`)) remove.mutate(m.id); }}><Trash2 /></Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <Card data-enter className="mt-6">
        <CardHeader><CardTitle>Invitations</CardTitle></CardHeader>
        <CardContent>
          {invites.data?.length ? (
            <ul className="divide-y divide-border">
              {invites.data.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <span>{i.email} <span className="text-muted-foreground">· {i.role.name}</span></span>
                  <span className="flex items-center gap-3">
                    <Badge tone={i.status === 'PENDING' ? 'warning' : i.status === 'ACCEPTED' ? 'success' : 'neutral'}>{i.status.toLowerCase()}</Badge>
                    {i.status === 'PENDING' && can('members.invite') && <Button variant="ghost" size="sm" onClick={() => revoke.mutate(i.id)}>Revoke</Button>}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No invitations yet.</p>}
        </CardContent>
      </Card>
    </>
  );
}

function InviteDialog({ orgId, roles, onDone }: { orgId: string; roles: RoleView[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [roleKey, setRoleKey] = useState('member');
  const [error, setError] = useState<string | null>(null);
  const invite = useMutation({
    mutationFn: () => api(`/organizations/${orgId}/invitations`, { method: 'POST', body: { email, roleKey } }),
    onSuccess: () => { setOpen(false); setEmail(''); onDone(); },
    onError: (e) => setError(e instanceof ApiError ? (e.details ? 'Enter a valid email address' : e.message) : 'Could not send invitation'),
  });
  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); setError(null); }}>
      <DialogTrigger asChild><Button><MailPlus />Invite member</Button></DialogTrigger>
      <DialogContent title="Invite a team member" description="They will receive an email link. The link only works for this email address and expires in 7 days.">
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); invite.mutate(); }}>
          <FormError message={error} />
          <Field label="Email" htmlFor="invite-email"><Input id="invite-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Role" htmlFor="invite-role">
            <Select id="invite-role" value={roleKey} onChange={(e) => setRoleKey(e.target.value)}>
              {roles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
            </Select>
          </Field>
          <Button type="submit" loading={invite.isPending}>Send invitation</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
