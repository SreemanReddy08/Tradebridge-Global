import Link from 'next/link';
import { Logo } from '@tradebridge/ui/components/logo';

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(0,560px)]">
      <aside className="relative hidden overflow-hidden bg-[var(--color-navy-950)] p-12 text-white lg:flex lg:flex-col">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_60%_at_30%_20%,rgb(95_141_255/0.28),transparent)]" />
        <Link href="/" className="relative text-white"><Logo className="[&_span]:text-white" /></Link>
        <div className="relative mt-auto max-w-md">
          <p className="text-3xl font-semibold leading-tight tracking-[-0.03em]">Connecting Indian businesses to global opportunities.</p>
          <ul className="mt-8 space-y-3 text-sm text-white/70">
            <li>Organisation-level data isolation on every request</li>
            <li>Multifactor authentication and session theft detection</li>
            <li>Verification badges that state exactly what was checked</li>
          </ul>
        </div>
      </aside>
      <main id="main" className="flex flex-col px-6 py-10 sm:px-12">
        <Link href="/" className="lg:hidden"><Logo /></Link>
        <div className="mx-auto my-auto w-full max-w-md py-10">
          <h1 className="text-3xl font-semibold tracking-[-0.03em]">{title}</h1>
          <p className="mt-2 text-muted-foreground">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <div role="alert" className="rounded-[var(--radius-md)] border border-[var(--color-danger-500)]/30 bg-[var(--color-danger-500)]/5 px-4 py-3 text-sm text-[var(--color-danger-500)]">{message}</div>;
}
