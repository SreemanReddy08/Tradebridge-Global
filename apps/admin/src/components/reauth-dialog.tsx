'use client';
import { useState } from 'react';
import { Button } from '@tradebridge/ui/components/button';
import { Dialog, DialogContent } from '@tradebridge/ui/components/dialog';
import { Field, Input } from '@tradebridge/ui/components/input';
import { api, ApiError } from '@tradebridge/ui/lib/api-client';

/** Step-up authentication prompt shown when the API answers REAUTH_REQUIRED. */
export function ReauthDialog({ open, onOpenChange, onConfirmed }: { open: boolean; onOpenChange: (v: boolean) => void; onConfirmed: () => void }) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Confirm it's you" description="This action is sensitive. Re-enter your password to continue.">
        <form className="grid gap-4" onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await api('/auth/reauth', { method: 'POST', body: { password, ...(code ? { code } : {}) } });
            setPassword('');
            setCode('');
            onOpenChange(false);
            onConfirmed();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Confirmation failed');
          } finally {
            setBusy(false);
          }
        }}>
          {error && <p role="alert" className="text-sm text-[var(--color-danger-500)]">{error}</p>}
          <Field label="Password" htmlFor="reauth-password"><Input id="reauth-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Field label="Authenticator code (if enabled)" htmlFor="reauth-code"><Input id="reauth-code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></Field>
          <Button type="submit" loading={busy}>Confirm</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
