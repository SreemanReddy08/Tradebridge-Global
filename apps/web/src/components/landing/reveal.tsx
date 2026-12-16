'use client';
import { useRef } from 'react';
import { registerGsap, prefersReducedMotion, useGSAP } from '@tradebridge/ui/lib/motion';

/** Scroll-triggered reveal for a section's [data-reveal] children (staggered, transform/opacity only). */
export function Reveal({ children, className, id, as: Tag = 'section', ...rest }: { children: React.ReactNode; className?: string; id?: string; as?: 'section' | 'div'; 'aria-labelledby'?: string }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const gsap = registerGsap();
      if (prefersReducedMotion()) return;
      gsap.from('[data-reveal]', {
        y: 28,
        opacity: 0,
        duration: 0.9,
        stagger: 0.08,
        ease: 'expo.out',
        scrollTrigger: { trigger: ref.current, start: 'top 80%', once: true },
      });
    },
    { scope: ref },
  );
  return (
    <Tag ref={ref as never} id={id} className={className} {...rest}>
      {children}
    </Tag>
  );
}

export function SectionHeading({ eyebrow, title, body, id }: { eyebrow: string; title: string; body?: string; id?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p data-reveal className="text-sm font-medium text-accent">{eyebrow}</p>
      <h2 data-reveal id={id} className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-balance md:text-[2.75rem] md:leading-[1.08]">{title}</h2>
      {body && <p data-reveal className="mt-4 text-lg leading-relaxed text-muted-foreground text-pretty">{body}</p>}
    </div>
  );
}
