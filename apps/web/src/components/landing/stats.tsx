'use client';
import { useRef } from 'react';
import { registerGsap, prefersReducedMotion, useGSAP } from '@tradebridge/ui/lib/motion';

/**
 * Animated figures. These are facts about the platform's configuration (counted from the
 * seed data), never trade volume, customer or verification statistics.
 */
const STATS = [
  { value: 17, label: 'Launch markets configured' },
  { value: 13, label: 'Currencies supported' },
  { value: 14, label: 'Industry categories' },
  { value: 11, label: 'Incoterms® 2020 rules referenced' },
];

export function Stats() {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const gsap = registerGsap();
      const els = gsap.utils.toArray<HTMLElement>('[data-stat]');
      if (prefersReducedMotion()) return;
      els.forEach((el) => {
        const target = Number(el.dataset.stat);
        const obj = { v: 0 };
        gsap.to(obj, {
          v: target,
          duration: 1.6,
          ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          onUpdate: () => (el.textContent = Math.round(obj.v).toString()),
        });
      });
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className="container-page">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-xl)] border border-border bg-border md:grid-cols-4">
        {STATS.map((s) => (
          <div key={s.label} className="bg-[var(--background)] px-6 py-7">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="mt-2 text-4xl font-semibold tracking-tight tabular-nums" data-stat={s.value}>{s.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
