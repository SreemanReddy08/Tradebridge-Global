'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Badge } from '@tradebridge/ui/components/badge';
import { Button } from '@tradebridge/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@tradebridge/ui/components/card';
import { Field, Input } from '@tradebridge/ui/components/input';
import { FormError } from '@/components/auth/auth-shell';
import { PageHeader } from '@/components/dashboard/shell';
import { api, ApiError } from '@/lib/api';
import { useMe } from '@/lib/queries';

export default function SecurityPage() {
  const me = useMe();
  const qc = useQueryClient();
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: () => api<{ otpauthUri: string; secret: string }>('/auth/mfa/totp/setup', { method: 'POST' }),
    onSuccess: async (r) => setSetup({ secret: r.secret, qr: await QRCode.toDataURL(r.otpauthUri, { margin: 1, width: 192 }) }),
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not start setup'),
  });
  const confirm = useMutation({
    mutationFn: () => api('/auth/mfa/totp/confirm', { method: 'POST', body: { code } }),
    onSuccess: () => { setSetup(null); setCode(''); void qc.invalidateQueries({ queryKey: ['me'] }); },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Verification failed'),
  });

  return (
    <>
      <PageHeader title="Security" description="Protect your account and your organisation's data." />
      <Card data-enter className="mt-8 max-w-2xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Two-step verification</CardTitle>
            {me.data?.mfaEnabled ? <Badge tone="success"><ShieldCheck className="size-3" />On</Badge> : <Badge>Off</Badge>}
          </div>
          <CardDescription>Require a code from an authenticator app (such as 1Password, Google Authenticator or Microsoft Authenticator) every time you sign in.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          {me.data?.mfaEnabled ? (
            <p className="text-sm text-muted-foreground">Two-step verification is protecting your account. Turning it off requires you to re-enter your password.</p>
          ) : setup ? (
            <form className="grid gap-5 sm:grid-cols-[auto_1fr]" onSubmit={(e) => { e.preventDefault(); setError(null); confirm.mutate(); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setup.qr} alt="QR code for your authenticator app" width={192} height={192} className="rounded-[var(--radius-md)] border border-border bg-white p-1" />
              <div className="grid content-start gap-4">
                <p className="text-sm text-muted-foreground">Scan the code, or enter this key manually:</p>
                <code className="break-all rounded-[var(--radius-md)] bg-muted px-3 py-2 font-mono text-xs">{setup.secret}</code>
                <Field label="6-digit code" htmlFor="totp"><Input id="totp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
                <Button type="submit" loading={confirm.isPending} disabled={code.length !== 6}>Turn on</Button>
              </div>
            </form>
          ) : (
            <Button onClick={() => { setError(null); start.mutate(); }} loading={start.isPending}>Set up two-step verification</Button>
          )}
        </CardContent>
      </Card>
    </>
  );
}
