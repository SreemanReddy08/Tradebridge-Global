'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { Button } from '@tradebridge/ui/components/button';
import { Magnetic } from '@tradebridge/ui/components/magnetic';
import { registerGsap, prefersReducedMotion, useGSAP } from '@tradebridge/ui/lib/motion';
import { useI18n } from '@/lib/i18n/provider';
import { TradeMap } from './trade-map';

export function Hero() {
  const { t } = useI18n();
  const router = useRouter();
  const root = useRef<HTMLElement>(null);
  const [q, setQ] = useState('');

  useGSAP(
    () => {
      const gsap = registerGsap();
      if (prefersReducedMotion()) return;
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.from('[data-hero-eyebrow]', { y: 12, opacity: 0, duration: 0.8 })
        .from('[data-hero-word]', { yPercent: 110, opacity: 0, duration: 1.1, stagger: 0.05 }, '-=0.5')
        .from('[data-hero-fade]', { y: 18, opacity: 0, duration: 0.9, stagger: 0.08 }, '-=0.7')
        .from('[data-hero-map]', { opacity: 0, scale: 0.98, duration: 1.4 }, '-=0.9');
      // Subtle parallax of the map while scrolling past the hero.
      gsap.to('[data-hero-map]', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } });
    },
    { scope: root },
  );

  const words = (s: string, accent = false) =>
    s.split(' ').map((w, i) => (
      <span key={`${w}-${i}`} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
        <span data-hero-word className={accent ? 'inline-block text-[var(--color-accent-600)] dark:text-[var(--color-accent-300)]' : 'inline-block'}>{w}&nbsp;</span>
      </span>
    ));

  return (
    <section ref={root} className="relative overflow-hidden pt-32 pb-16 md:pt-40">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[720px] bg-[radial-gradient(60%_50%_at_50%_0%,color-mix(in_oklab,var(--accent)_14%,transparent),transparent_70%)]" />
      <div className="container-page">
        <div className="mx-auto max-w-5xl text-center">
          <p data-hero-eyebrow className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground shadow-soft">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden />
            {t.hero.eyebrow}
          </p>
          <h1 className="mt-7 text-display font-semibold tracking-[-0.035em] text-balance">
            <span className="block">{words(t.hero.title1)}</span>
            <span className="block">{words(t.hero.title2, true)}</span>
          </h1>
          <p data-hero-fade className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground text-pretty">{t.hero.subtitle}</p>

          <form
            data-hero-fade
            role="search"
            className="mx-auto mt-10 flex max-w-xl items-center gap-2 rounded-full border border-border bg-card p-1.5 pl-5 shadow-lift focus-within:ring-4 focus-within:ring-accent/15"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/search?q=${encodeURIComponent(q.trim())}`);
            }}
          >
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <label htmlFor="hero-search" className="sr-only">{t.hero.searchPlaceholder}</label>
            <input id="hero-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.hero.searchPlaceholder} className="h-11 min-w-0 flex-1 bg-transparent text-[0.95rem] outline-none placeholder:text-muted-foreground/70" maxLength={120} />
            <Button type="submit" size="md">{t.hero.search}</Button>
          </form>

          <div data-hero-fade className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Magnetic>
              <Button asChild size="lg" variant="accent">
                <Link href="/register?intent=buyer">{t.hero.ctaBuyer}<ArrowRight /></Link>
              </Button>
            </Magnetic>
            <Magnetic>
              <Button asChild size="lg" variant="secondary">
                <Link href="/register?intent=seller">{t.hero.ctaSeller}</Link>
              </Button>
            </Magnetic>
          </div>
        </div>
        <div data-hero-map className="mx-auto mt-16 max-w-6xl will-change-transform">
          <TradeMap />
        </div>
      </div>
    </section>
  );
}
