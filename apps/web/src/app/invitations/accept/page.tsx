'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@tradebridge/ui/components/button';
import { AuthShell, FormError } from '@/components/auth/auth-shell';
import { api, ApiError } from '@/lib/api';
import { useWorkspace } from '@/lib/store';

/** The token travels in the URL fragment so it never reaches server logs or Referer headers. */
export default function AcceptInvitationPage() {
  const router = useRouter();
  const setActive = useWorkspace((s) => s.setActiveOrg);
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'needs-login' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (t) sessionStorage.setItem('tb_invite', t);
    setToken(t ?? sessionStorage.getItem('tb_invite'));
  }, []);

  const accept = async () => {
    setState('busy');
    try {
      const r = await api<{ organizationId: string }>('/invitations/accept', { method: 'POST', body: { token } });
      sessionStorage.removeItem('tb_invite');
      setActive(r.organizationId);
      router.push('/dashboard');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setState('needs-login');
      else { setState('error'); setError(e instanceof ApiError ? e.message : 'Could not accept invitation'); }
    }
  };

  return (
    <AuthShell title="Join your team" subtitle="You have been invited to a TradeBridge organisation.">
      <div className="grid gap-4">
        <FormError message={error} />
        {!token ? <p className="text-sm text-muted-foreground">This invitation link is incomplete. Open the link from your email again.</p>
          : state === 'needs-login' ? (
            <>
              <p className="text-sm text-muted-foreground">Sign in, or create an account with the email address the invitation was sent to, then return to this page.</p>
              <div className="grid grid-cols-2 gap-3">
                <Button asChild variant="secondary"><Link href="/login?next=/invitations/accept">Sign in</Link></Button>
                <Button asChild><Link href="/register">Create account</Link></Button>
              </div>
            </>
          ) : <Button size="lg" onClick={accept} loading={state === 'busy'}>Accept invitation</Button>}
      </div>
    </AuthShell>
  );
}
