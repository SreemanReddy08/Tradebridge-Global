'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { LoginResult } from '@tradebridge/types';
import { Button } from '@tradebridge/ui/components/button';
import { Field, Input } from '@tradebridge/ui/components/input';
import { Logo } from '@tradebridge/ui/components/logo';
import { api, ApiError } from '@tradebridge/ui/lib/api-client';

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ticket, setTicket] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (ticket) {
        await api<LoginResult>('/auth/mfa/verify', { method: 'POST', body: { mfaTicket: ticket, code } });
        router.push('/');
      } else {
        const r = await api<LoginResult>('/auth/login', { method: 'POST', body: { email, password } });
        if (r.status === 'MFA_REQUIRED') setTicket(r.mfaTicket);
        else router.push('/');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-[var(--color-navy-950)] px-6">
      <form onSubmit={submit} className="w-full max-w-sm rounded-[var(--radius-2xl)] border border-border bg-[var(--background)] p-8 shadow-lift">
        <Logo />
        <h1 className="mt-6 text-xl font-semibold">Administration</h1>
        <p className="mt-1 text-sm text-muted-foreground">Restricted to TradeBridge staff. All actions are audited.</p>
        <div className="mt-6 grid gap-4">
          {error && <p role="alert" className="text-sm text-[var(--color-danger-500)]">{error}</p>}
          {ticket ? (
            <Field label="Authenticator code" htmlFor="code"><Input id="code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus /></Field>
          ) : (
            <>
              <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <Field label="Password" htmlFor="password"><Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            </>
          )}
          <Button type="submit" loading={busy}>{ticket ? 'Verify' : 'Sign in'}</Button>
        </div>
      </form>
    </main>
  );
}
