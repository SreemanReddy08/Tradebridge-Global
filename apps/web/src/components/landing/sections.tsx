'use client';
import Link from 'next/link';
import { useRef } from 'react';
import {
  Armchair, BadgeCheck, Car, Check, Cog, Cpu, FileCheck2, FileSearch, FlaskConical, Footprints, Gem, Handshake,
  KeyRound, Landmark, Lock, MapPin, MessagesSquare, Package, Pill, ScrollText, Search, Shield, Shirt, Sparkles, Wheat, Factory, ClipboardList, Scale,
} from 'lucide-react';
import { Accordion, AccordionItem } from '@tradebridge/ui/components/accordion';
import { Badge, DemoBadge } from '@tradebridge/ui/components/badge';
import { Button } from '@tradebridge/ui/components/button';
import { registerGsap, prefersReducedMotion, useGSAP } from '@tradebridge/ui/lib/motion';
import { useI18n } from '@/lib/i18n/provider';
import { Reveal, SectionHeading } from './reveal';

export function RoutesIntro() {
  const { t } = useI18n();
  return (
    <Reveal className="py-24">
      <div className="container-page">
        <SectionHeading eyebrow="Global reach" title={t.sections.routesTitle} body={t.sections.routesBody} />
      </div>
    </Reveal>
  );
}

const FEATURED = [
  { name: 'Deccan Textiles', city: 'Hyderabad, Telangana', category: 'Home textiles', moq: '300 pieces', lead: '30–45 days', tags: ['Cotton towels', 'Bed linen', 'Private label'] },
  { name: 'Narmada Precision Works', city: 'Rajkot, Gujarat', category: 'Engineering goods', moq: '1,000 units', lead: '45–60 days', tags: ['CNC turned parts', 'Brass fittings'] },
  { name: 'Malabar Spice Collective', city: 'Kochi, Kerala', category: 'Spices', moq: '500 kg', lead: '20–30 days', tags: ['Black pepper', 'Cardamom', 'Bulk & retail packs'] },
];

export function Featured() {
  const { t } = useI18n();
  return (
    <Reveal className="py-24" id="featured" aria-labelledby="featured-title">
      <div className="container-page">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p data-reveal className="text-sm font-medium text-accent">Marketplace preview</p>
            <h2 data-reveal id="featured-title" className="mt-3 text-3xl font-semibold tracking-[-0.03em] md:text-[2.5rem]">{t.sections.featuredTitle}</h2>
          </div>
          <p data-reveal className="max-w-md text-sm text-muted-foreground">
            These profiles are demonstration content, not real companies. Live supplier profiles show exactly which documents were verified, and when.
          </p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {FEATURED.map((s) => (
            <article key={s.name} data-reveal className="group relative flex flex-col rounded-[var(--radius-xl)] border border-border bg-card p-6 shadow-soft transition-[transform,box-shadow] duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1 hover:shadow-lift">
              <div className="flex items-start justify-between gap-3">
                <div className="grid size-11 place-items-center rounded-[var(--radius-md)] bg-muted text-sm font-semibold">{s.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</div>
                <DemoBadge />
              </div>
              <h3 className="mt-5 text-lg font-semibold tracking-tight">{s.name}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="size-3.5" aria-hidden />{s.city}</p>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-muted-foreground">Min. order</dt><dd className="font-medium">{s.moq}</dd></div>
                <div><dt className="text-muted-foreground">Lead time</dt><dd className="font-medium">{s.lead}</dd></div>
              </dl>
              <div className="mt-5 flex flex-wrap gap-1.5">
                {s.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
              </div>
              <p className="mt-auto pt-6 text-xs text-muted-foreground">Verification: not verified (demonstration profile)</p>
            </article>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

const CATEGORIES = [
  { icon: Shirt, name: 'Textiles & apparel', slug: 'textiles-apparel' },
  { icon: Armchair, name: 'Home textiles & decor', slug: 'home-textiles' },
  { icon: Cog, name: 'Engineering goods', slug: 'engineering-goods' },
  { icon: Car, name: 'Auto components', slug: 'auto-components' },
  { icon: Pill, name: 'Pharmaceuticals', slug: 'pharmaceuticals' },
  { icon: FlaskConical, name: 'Chemicals', slug: 'chemicals' },
  { icon: Gem, name: 'Gems & jewellery', slug: 'gems-jewellery' },
  { icon: Footprints, name: 'Leather & footwear', slug: 'leather-footwear' },
  { icon: Wheat, name: 'Agri & processed food', slug: 'agri-food' },
  { icon: Cpu, name: 'Electronics', slug: 'electronics' },
  { icon: Package, name: 'Plastics & packaging', slug: 'plastics-packaging' },
  { icon: Factory, name: 'Steel & metals', slug: 'steel-metals' },
];

export function Categories() {
  const { t } = useI18n();
  return (
    <Reveal className="py-24" aria-labelledby="categories-title">
      <div className="container-page">
        <SectionHeading id="categories-title" eyebrow="Industries" title={t.sections.categoriesTitle} body="From MSMEs making a few hundred units to industrial manufacturers running multiple facilities." />
        <ul className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {CATEGORIES.map(({ icon: Icon, name, slug }) => (
            <li key={slug} data-reveal>
              <Link href={`/search?category=${slug}`} className="group flex items-center gap-3 rounded-[var(--radius-lg)] border border-border bg-card px-4 py-4 transition hover:border-accent/40 hover:shadow-soft">
                <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-md)] bg-muted text-muted-foreground transition group-hover:bg-accent/10 group-hover:text-accent"><Icon className="size-4" aria-hidden /></span>
                <span className="text-sm font-medium">{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Reveal>
  );
}

const STEPS = [
  { icon: Search, title: 'Discover', body: 'Search by product, HS code, state or city, MOQ, capacity, certifications and verification status. Fuzzy search forgives typos.' },
  { icon: ClipboardList, title: 'Request quotations', body: 'Publish a public or invitation-only RFQ with quantities, target budget, Incoterms, certifications and packaging needs.' },
  { icon: MessagesSquare, title: 'Negotiate securely', body: 'Compare quotations side by side, send counteroffers and keep every revision in an auditable negotiation history.' },
  { icon: Handshake, title: 'Issue the purchase order', body: 'Accept a quotation and a purchase order record is generated for both parties, with shipments tracked against it.' },
];

export function HowItWorks() {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const gsap = registerGsap();
      if (prefersReducedMotion()) return;
      gsap.fromTo('[data-progress]', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top 70%', end: 'bottom 60%', scrub: true } });
      gsap.utils.toArray<HTMLElement>('[data-step]').forEach((el) => {
        gsap.from(el, { opacity: 0.25, x: 16, duration: 0.6, scrollTrigger: { trigger: el, start: 'top 75%', once: true } });
      });
    },
    { scope: ref },
  );
  return (
    <Reveal className="py-24" id="how" aria-labelledby="how-title">
      <div className="container-page grid gap-14 lg:grid-cols-[1fr_1.2fr]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p data-reveal className="text-sm font-medium text-accent">How it works</p>
          <h2 data-reveal id="how-title" className="mt-3 text-3xl font-semibold tracking-[-0.03em] md:text-[2.75rem] md:leading-[1.08]">{t.sections.howTitle}</h2>
          <p data-reveal className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground">Every important change, from a quotation revision to an accepted order, is recorded with who did it and when.</p>
        </div>
        <div ref={ref} className="relative pl-10">
          <span className="absolute left-[15px] top-2 bottom-2 w-px bg-border" aria-hidden />
          <span data-progress className="absolute left-[15px] top-2 bottom-2 w-px origin-top bg-accent" aria-hidden />
          <ol className="space-y-14">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <li key={title} data-step className="relative">
                <span className="absolute -left-10 grid size-8 place-items-center rounded-full border border-border bg-[var(--background)] text-xs font-semibold">{i + 1}</span>
                <Icon className="size-5 text-accent" aria-hidden />
                <h3 className="mt-3 text-xl font-semibold tracking-tight">{title}</h3>
                <p className="mt-2 max-w-lg leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Reveal>
  );
}

const VERIFY = [
  { icon: FileCheck2, title: 'Submit documents', body: 'GSTIN, Importer Exporter Code (IEC), Udyam registration, incorporation documents, address proof and authorised representative ID. Stored encrypted in private storage.' },
  { icon: FileSearch, title: 'Automated checks', body: 'Format validation, duplicate-business detection and official registry checks where an authorised integration is available.' },
  { icon: Scale, title: 'Manual review', body: 'A verification officer reviews each document. Rejections always include a reason, and every decision can be appealed.' },
  { icon: BadgeCheck, title: 'A precise badge', body: 'The badge lists exactly what was verified and when it expires. Documents are re-verified before they lapse.' },
];

export function Verification() {
  const { t } = useI18n();
  return (
    <Reveal className="bg-[var(--color-navy-950)] py-28 text-white dark:bg-white/[0.02]" id="verification" aria-labelledby="verification-title">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p data-reveal className="text-sm font-medium text-[var(--color-accent-300)]">Business verification (KYB)</p>
          <h2 data-reveal id="verification-title" className="mt-3 text-3xl font-semibold tracking-[-0.03em] md:text-[2.75rem] md:leading-[1.08]">{t.sections.verificationTitle}</h2>
        </div>
        <div className="mt-16 grid gap-10 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <ol className="grid gap-4 sm:grid-cols-2">
            {VERIFY.map(({ icon: Icon, title, body }) => (
              <li key={title} data-reveal className="rounded-[var(--radius-xl)] border border-white/10 bg-white/[0.03] p-6">
                <Icon className="size-5 text-[var(--color-accent-300)]" aria-hidden />
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{body}</p>
              </li>
            ))}
          </ol>
          <div data-reveal className="rounded-[var(--radius-2xl)] border border-white/10 bg-white/[0.04] p-7 backdrop-blur">
            <div className="flex items-center justify-between">
              <p className="text-sm text-white/60">Example badge</p>
              <span className="rounded-full bg-[var(--color-warning-500)]/15 px-2.5 py-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-[var(--color-warning-500)]">Demo</span>
            </div>
            <div className="mt-5 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-[var(--color-success-500)]/15 text-[var(--color-success-500)]"><BadgeCheck className="size-5" /></span>
              <div>
                <p className="font-semibold">Business documents verified</p>
                <p className="text-xs text-white/55">Reviewed by TradeBridge verification team</p>
              </div>
            </div>
            <ul className="mt-6 space-y-2.5 text-sm">
              {['GSTIN registration active', 'IEC issued by DGFT', 'Registered address confirmed'].map((x) => (
                <li key={x} className="flex items-center gap-2.5"><Check className="size-4 text-[var(--color-success-500)]" />{x}</li>
              ))}
            </ul>
            <p className="mt-6 border-t border-white/10 pt-4 text-xs leading-relaxed text-white/55">
              Verified on a stated date, valid until a stated expiry. A badge confirms documents, not product quality or business performance.
            </p>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

export function Opportunities() {
  const { t } = useI18n();
  const items = [
    { icon: Landmark, title: 'Announced vs. legally effective', body: 'Every trade policy is labelled with its status. An announced change is never presented as an applicable tariff rate.' },
    { icon: ScrollText, title: 'Sources on every figure', body: 'Tariff and policy records store the source (DGFT, CBIC, USITC, USTR or the destination customs authority), effective dates and the last verification date.' },
    { icon: Sparkles, title: 'Landed-cost estimates', body: 'Estimate duty, freight and fees by HS code and Incoterm. Results are clearly marked as estimates that need professional customs confirmation.' },
  ];
  return (
    <Reveal className="py-28" id="opportunities" aria-labelledby="opp-title">
      <div className="container-page">
        <SectionHeading id="opp-title" eyebrow="Trade intelligence" title={t.sections.opportunitiesTitle} body="Trade agreements and tariffs change. TradeBridge helps you act on them without depending on any single policy." />
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {items.map(({ icon: Icon, title, body }) => (
            <div key={title} data-reveal className="rounded-[var(--radius-xl)] border border-border p-7">
              <Icon className="size-5 text-accent" aria-hidden />
              <h3 className="mt-4 text-lg font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

export function Advantages() {
  const { t } = useI18n();
  const items = [
    { icon: Shield, title: 'Strict tenant isolation', body: 'Every request is checked against your organisation membership on the server. Other companies cannot see your RFQs, quotations or messages.' },
    { icon: KeyRound, title: 'Modern account security', body: 'Multifactor authentication, refresh-token rotation with theft detection, and step-up confirmation for sensitive actions.' },
    { icon: Lock, title: 'Encrypted documents', body: 'Business documents live in encrypted private storage and are shared only through short-lived signed links.' },
    { icon: ScrollText, title: 'Tamper-evident audit trail', body: 'Security-relevant actions are written to an append-only, hash-chained log.' },
    { icon: Sparkles, title: 'Explainable matching', body: 'Supplier recommendations use transparent rules, and every match tells you why it was suggested.' },
    { icon: Landmark, title: 'No funds held', body: 'TradeBridge does not hold customer money. Payments go through licensed payment partners.' },
  ];
  return (
    <Reveal className="py-28" id="advantages" aria-labelledby="adv-title">
      <div className="container-page">
        <SectionHeading id="adv-title" eyebrow="Why TradeBridge" title={t.sections.advantagesTitle} />
        <div className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ icon: Icon, title, body }) => (
            <div key={title} data-reveal>
              <span className="grid size-10 place-items-center rounded-[var(--radius-md)] bg-accent/10 text-accent"><Icon className="size-5" aria-hidden /></span>
              <h3 className="mt-4 font-semibold tracking-tight">{title}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </Reveal>
  );
}

const PLANS = [
  { name: 'Free', price: 'Free', note: 'For every business', features: ['Business profile and verification', 'Product catalogue', 'Search and supplier discovery', 'Respond to RFQs', 'Secure messaging'], cta: 'Create a free account', href: '/register', highlight: false },
  { name: 'Seller Premium', price: 'Announced at launch', note: 'For growing exporters', features: ['Everything in Free', 'Featured listings (clearly labelled)', 'Advanced buyer analytics', 'Lead management', 'Priority verification review'], cta: 'Join as a supplier', href: '/register?intent=seller', highlight: true },
  { name: 'Enterprise Procurement', price: 'Custom', note: 'For procurement teams', features: ['Everything in Free', 'Team roles and approvals', 'Invitation-only RFQs at scale', 'SSO readiness', 'Dedicated support'], cta: 'Talk to us', href: '/register?intent=buyer', highlight: false },
];

export function Pricing() {
  const { t } = useI18n();
  return (
    <Reveal className="py-28" id="pricing" aria-labelledby="pricing-title">
      <div className="container-page">
        <SectionHeading id="pricing-title" eyebrow="Plans" title={t.sections.pricingTitle} body="Essential discovery stays free so small businesses are never priced out." />
        <div className="mt-14 grid gap-5 lg:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.name} data-reveal className={`flex flex-col rounded-[var(--radius-2xl)] border p-8 ${p.highlight ? 'border-transparent bg-[var(--color-navy-950)] text-white shadow-lift dark:bg-white/[0.06]' : 'border-border bg-card'}`}>
              <h3 className="font-semibold">{p.name}</h3>
              <p className={`text-sm ${p.highlight ? 'text-white/60' : 'text-muted-foreground'}`}>{p.note}</p>
              <p className="mt-6 text-3xl font-semibold tracking-tight">{p.price}</p>
              <ul className="mt-6 space-y-3 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2.5"><Check className={`mt-0.5 size-4 shrink-0 ${p.highlight ? 'text-[var(--color-accent-300)]' : 'text-accent'}`} />{f}</li>
                ))}
              </ul>
              <Button asChild className="mt-8" variant={p.highlight ? 'accent' : 'secondary'}><Link href={p.href}>{p.cta}</Link></Button>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Plans are indicative and may change before launch. Sponsored listings are always labelled as sponsored.</p>
      </div>
    </Reveal>
  );
}

const FAQS: [string, string][] = [
  ['Who can join TradeBridge Global?', 'Any registered business: international buyers and procurement teams, and Indian manufacturers, exporters, wholesalers, SMEs and MSMEs. One organisation can act as both buyer and seller.'],
  ['What does a verified badge mean?', 'It means specific documents (for example GSTIN, IEC or registered address) were checked on a stated date. The badge lists exactly what was verified. It is not a guarantee of product quality or business performance.'],
  ['Does TradeBridge handle payments or escrow?', 'No. TradeBridge does not hold customer funds or provide escrow. Future payment features will run through licensed, regulated payment partners.'],
  ['Are tariff and duty figures exact?', 'No. Duty and landed-cost figures are estimates based on recorded sources and dates, and must be confirmed by a licensed customs broker or professional before you rely on them.'],
  ['How is my company’s data protected?', 'Organisation data is isolated on the server for every request, documents are encrypted at rest, sessions use HttpOnly cookies with token rotation, and security-relevant actions are written to a tamper-evident audit log.'],
  ['Which languages and currencies are supported?', 'English and Hindi today, with more Indian and international languages planned. Prices can be shown in USD, INR, EUR, GBP, AED and other major currencies.'],
];

export function Faq() {
  const { t } = useI18n();
  return (
    <Reveal className="py-28" id="faq" aria-labelledby="faq-title">
      <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <p data-reveal className="text-sm font-medium text-accent">FAQ</p>
          <h2 data-reveal id="faq-title" className="mt-3 text-3xl font-semibold tracking-[-0.03em] md:text-[2.5rem]">{t.sections.faqTitle}</h2>
        </div>
        <div data-reveal>
          <Accordion type="single" collapsible>
            {FAQS.map(([q, a], i) => <AccordionItem key={q} value={`q${i}`} question={q}>{a}</AccordionItem>)}
          </Accordion>
        </div>
      </div>
    </Reveal>
  );
}

export function FinalCta() {
  return (
    <Reveal className="pb-28">
      <div className="container-page">
        <div data-reveal className="relative overflow-hidden rounded-[var(--radius-2xl)] bg-[var(--color-navy-950)] px-8 py-16 text-center text-white md:py-20 dark:bg-white/[0.05]">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(50%_80%_at_50%_0%,rgb(95_141_255/0.25),transparent)]" />
          <h2 className="relative text-3xl font-semibold tracking-[-0.03em] md:text-5xl">Start trading with confidence.</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-white/70">Create your organisation in minutes. Invite your team, complete verification and start sourcing or selling.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" variant="accent"><Link href="/register?intent=buyer">Register as a buyer</Link></Button>
            <Button asChild size="lg" className="bg-white text-[var(--color-navy-950)] hover:bg-white/90"><Link href="/register?intent=seller">Register as a supplier</Link></Button>
          </div>
        </div>
      </div>
    </Reveal>
  );
}
