'use client';
import Link from 'next/link';
import { Logo } from '@tradebridge/ui/components/logo';
import { useI18n } from '@/lib/i18n/provider';

const columns = [
  { title: 'Platform', links: [['Marketplace', '/search'], ['Request for quotation', '/register?intent=buyer'], ['Become a supplier', '/register?intent=seller'], ['Plans', '/#pricing']] },
  { title: 'Trust', links: [['Verification', '/#verification'], ['Security', '/#advantages'], ['Responsible disclosure', 'mailto:security@tradebridge.example']] },
  { title: 'Company', links: [['How it works', '/#how'], ['FAQ', '/#faq'], ['Sign in', '/login']] },
] as const;

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-border">
      <div className="container-page grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{t.footer.tagline}</p>
          <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
            TradeBridge Global is a discovery and communication platform. It does not hold customer funds or provide escrow. Duty and landed-cost figures are estimates and require confirmation by a licensed customs professional.
          </p>
        </div>
        {columns.map((c) => (
          <div key={c.title}>
            <h3 className="text-sm font-semibold">{c.title}</h3>
            <ul className="mt-4 space-y-3">
              {c.links.map(([label, href]) => (
                <li key={label}><Link href={href} className="text-sm text-muted-foreground transition hover:text-foreground">{label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container-page flex flex-col justify-between gap-2 border-t border-border py-6 text-xs text-muted-foreground sm:flex-row">
        <p>© {new Date().getFullYear()} TradeBridge Global. {t.footer.rights}</p>
        <p>Pre-launch build. Listings marked “Demo” are illustrative.</p>
      </div>
    </footer>
  );
}
