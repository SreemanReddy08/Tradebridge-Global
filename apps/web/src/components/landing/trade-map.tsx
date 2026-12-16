'use client';
import { useRef } from 'react';
import { registerGsap, prefersReducedMotion, useGSAP } from '@tradebridge/ui/lib/motion';

// Equirectangular projection onto a 1000×500 canvas.
const project = (lon: number, lat: number) => ({ x: ((lon + 180) / 360) * 1000, y: ((90 - lat) / 180) * 500 });

const HUB = { name: 'India', ...project(77, 20) };
const DESTINATIONS: { name: string; region: string; x: number; y: number; primary?: boolean }[] = [
  { name: 'New York', region: 'USA', ...project(-74, 40.7), primary: true },
  { name: 'Los Angeles', region: 'USA', ...project(-118.2, 34), primary: true },
  { name: 'Toronto', region: 'Canada', ...project(-79.4, 43.7) },
  { name: 'London', region: 'UK', ...project(-0.1, 51.5) },
  { name: 'Rotterdam', region: 'EU', ...project(4.5, 51.9) },
  { name: 'Dubai', region: 'UAE', ...project(55.3, 25.2) },
  { name: 'Nairobi', region: 'Kenya', ...project(36.8, -1.3) },
  { name: 'Johannesburg', region: 'South Africa', ...project(28, -26.2) },
  { name: 'Singapore', region: 'Singapore', ...project(103.8, 1.35) },
  { name: 'Sydney', region: 'Australia', ...project(151.2, -33.9) },
];

function arc(from: { x: number; y: number }, to: { x: number; y: number }) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  return `M${from.x.toFixed(1)},${from.y.toFixed(1)} Q${mx.toFixed(1)},${(my - dist * 0.32).toFixed(1)} ${to.x.toFixed(1)},${to.y.toFixed(1)}`;
}

/**
 * Lightweight SVG trade-route visualisation (no WebGL). Routes draw on with stroke-dashoffset,
 * then a pulse travels each route. Purely decorative: the same information is in the caption.
 */
export function TradeMap() {
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const gsap = registerGsap();
      const routes = gsap.utils.toArray<SVGPathElement>('[data-route]');
      const pulses = gsap.utils.toArray<SVGCircleElement>('[data-pulse]');
      if (prefersReducedMotion()) return;
      routes.forEach((p) => {
        const len = p.getTotalLength();
        gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
      });
      const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 85%', once: true } });
      tl.from('[data-node]', { scale: 0, transformOrigin: 'center', opacity: 0, duration: 0.6, stagger: 0.04, ease: 'back.out(2)' })
        .to(routes, { strokeDashoffset: 0, duration: 1.6, stagger: 0.09, ease: 'power2.inOut' }, '-=0.3');
      pulses.forEach((c, i) => {
        const path = routes[i];
        if (!path) return;
        const len = path.getTotalLength();
        const state = { t: 0 };
        gsap.to(state, {
          t: 1,
          duration: 3.2 + (i % 4) * 0.5,
          repeat: -1,
          delay: 1.8 + i * 0.25,
          ease: 'none',
          onUpdate: () => {
            const pt = path.getPointAtLength(state.t * len);
            c.setAttribute('cx', pt.x.toFixed(1));
            c.setAttribute('cy', pt.y.toFixed(1));
            c.setAttribute('opacity', String(Math.sin(state.t * Math.PI)));
          },
        });
      });
    },
    { scope: root },
  );

  const lats = [-60, -30, 0, 30, 60];
  const lons = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150];

  return (
    <figure className="relative overflow-hidden rounded-[var(--radius-2xl)] border border-border bg-card shadow-lift">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_60%_at_70%_40%,color-mix(in_oklab,var(--accent)_10%,transparent),transparent)]" />
      <svg ref={root} viewBox="0 40 1000 380" className="relative block w-full" role="img" aria-labelledby="trade-map-title">
        <title id="trade-map-title">Trade routes connecting India with North America, Europe, the Middle East, Africa, Southeast Asia and Australia</title>
        <g className="stroke-[var(--border)]" strokeWidth="1" fill="none">
          {lats.map((lat) => <line key={lat} x1="0" x2="1000" y1={project(0, lat).y} y2={project(0, lat).y} strokeDasharray="2 6" />)}
          {lons.map((lon) => <line key={lon} y1="40" y2="420" x1={project(lon, 0).x} x2={project(lon, 0).x} strokeDasharray="2 6" />)}
        </g>
        <defs>
          <linearGradient id="route" x1="0" x2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.15" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        {DESTINATIONS.map((d) => (
          <path key={d.name} data-route d={arc(HUB, d)} fill="none" stroke="url(#route)" strokeWidth={d.primary ? 2 : 1.25} strokeLinecap="round" />
        ))}
        {DESTINATIONS.map((d) => <circle key={`p-${d.name}`} data-pulse r="2.6" cx={HUB.x} cy={HUB.y} className="fill-accent" opacity="0" />)}
        {DESTINATIONS.map((d) => (
          <g key={`n-${d.name}`} data-node>
            <circle cx={d.x} cy={d.y} r="3.2" className="fill-foreground" />
            <text x={d.x} y={d.y - 9} textAnchor="middle" className="fill-muted-foreground text-[10px] font-medium">{d.name}</text>
          </g>
        ))}
        <g data-node>
          <circle cx={HUB.x} cy={HUB.y} r="16" className="fill-accent/15" />
          <circle cx={HUB.x} cy={HUB.y} r="6" className="fill-accent" />
          <text x={HUB.x} y={HUB.y + 28} textAnchor="middle" className="fill-foreground text-[12px] font-semibold">India</text>
        </g>
      </svg>
      <figcaption className="relative flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
        <span>Launch corridor: India → United States. Architected for every route shown.</span>
        <span>Illustrative routes, not shipment data.</span>
      </figcaption>
    </figure>
  );
}
