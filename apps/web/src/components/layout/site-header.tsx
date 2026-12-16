'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Button } from '@tradebridge/ui/components/button';
import { Logo } from '@tradebridge/ui/components/logo';
import { cn } from '@tradebridge/ui/lib/cn';
import { gsap, prefersReducedMotion } from '@tradebridge/ui/lib/motion';
import { useI18n } from '@/lib/i18n/provider';
import { LanguageSelect } from './language-select';
import { ThemeToggle } from './theme-toggle';

export function SiteHeader() {
  const { t } = useI18n();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const links = [
    { href: '/search', label: t.nav.marketplace },
    { href: '/#how', label: t.nav.howItWorks },
    { href: '/#verification', label: t.nav.verification },
    { href: '/#pricing', label: t.nav.pricing },
    { href: '/#faq', label: t.nav.faq },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Animated hover indicator that glides between nav items (transform/opacity only).
  const moveTo = (el: HTMLElement | null) => {
    const ind = indicator.current;
    const nav = navRef.current;
    if (!ind || !nav) return;
    if (!el) {
      gsap.to(ind, { opacity: 0, duration: 0.2 });
      return;
    }
    const n = nav.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const d = prefersReducedMotion() ? 0 : 0.35;
    gsap.to(ind, { x: r.left - n.left, width: r.width, opacity: 1, duration: d, ease: 'power3.out' });
  };

  return (
    <header className={cn('fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-300', scrolled ? 'bg-glass shadow-[0_1px_0_var(--border)] backdrop-blur-xl' : 'bg-transparent')}>
      <div className="container-page flex h-16 items-center justify-between gap-6">
        <Link href="/" aria-label="TradeBridge Global home" className="shrink-0">
          <Logo />
        </Link>
        <nav aria-label="Primary" className="relative hidden items-center lg:flex" ref={navRef} onMouseLeave={() => moveTo(null)}>
          <span ref={indicator} className="pointer-events-none absolute left-0 top-1/2 h-8 -translate-y-1/2 rounded-full bg-muted opacity-0" aria-hidden />
          {links.map((l) => (
            <Link key={l.href} href={l.href} onMouseEnter={(e) => moveTo(e.currentTarget)} onFocus={(e) => moveTo(e.currentTarget)} className="relative px-3.5 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-1 lg:flex">
          <LanguageSelect />
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm"><Link href="/login">{t.nav.signIn}</Link></Button>
          <Button asChild size="sm"><Link href="/register">{t.nav.getStarted}</Link></Button>
        </div>
        <button className="grid size-10 place-items-center rounded-full lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((v) => !v)}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="border-t border-border bg-[var(--background)] lg:hidden">
          <nav aria-label="Mobile" className="container-page flex flex-col py-4">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="py-3 text-base">{l.label}</Link>
            ))}
            <div className="mt-3 flex items-center gap-2">
              <LanguageSelect />
              <ThemeToggle />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Button asChild variant="secondary"><Link href="/login">{t.nav.signIn}</Link></Button>
              <Button asChild><Link href="/register">{t.nav.getStarted}</Link></Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
