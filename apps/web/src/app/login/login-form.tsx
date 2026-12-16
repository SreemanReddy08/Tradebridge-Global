'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { LoginResult } from '@tradebridge/types';
import { loginSchema, type LoginInput } from '@tradebridge/validation';
import { Button } from '@tradebridge/ui/components/button';
import { Field, Input } from '@tradebridge/ui/components/input';
import { AuthShell, FormError } from '@/components/auth/auth-shell';
import { api, ApiError } from '@/lib/api';

function safeNext(v: string | null): string {
  // Only same-site relative paths: prevents open redirects.
  return v && v.startsWith('/') && !v.startsWith('//') ? v : '/dashboard';
}

export function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const r = await api<LoginResult>('/auth/login', { method: 'POST', body: values });
      if (r.status === 'MFA_REQUIRED') setTicket(r.mfaTicket);
      else router.push(next);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Unable to sign in');
    }
  });

  const onMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api<LoginResult>('/auth/mfa/verify', { method: 'POST', body: { mfaTicket: ticket, code } });
      router.push(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  };

  if (ticket) {
    return (
      <AuthShell title="Two-step verification" subtitle="Enter the 6-digit code from your authenticator app.">
        <form onSubmit={onMfa} className="grid gap-5">
          <FormError message={error} />
          <Field label="Authentication code" htmlFor="code">
            <Input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
          </Field>
          <Button type="submit" size="lg" loading={busy} disabled={code.length !== 6}>Verify and continue</Button>
        </form>
      </AuthShell>
    );
  }

  const { errors, isSubmitting } = form.formState;
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your TradeBridge workspace." footer={<>New to TradeBridge? <Link href="/register" className="font-medium text-accent hover:underline">Create an account</Link></>}>
      <form onSubmit={onSubmit} className="grid gap-5" noValidate>
        <FormError message={error} />
        <Field label="Work email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...form.register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...form.register('password')} />
        </Field>
        <Button type="submit" size="lg" loading={isSubmitting}>Sign in</Button>
      </form>
    </AuthShell>
  );
}
