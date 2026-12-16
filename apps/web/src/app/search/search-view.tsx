'use client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { MapPin, Search, ShieldCheck } from 'lucide-react';
import { Badge, DemoBadge } from '@tradebridge/ui/components/badge';
import { Button } from '@tradebridge/ui/components/button';
import { Input, Select } from '@tradebridge/ui/components/input';
import { api } from '@/lib/api';

interface Result {
  id: string; name: string; hsCode: string | null; moq: string; moqUnit: string; origin: string | null; sponsored: boolean; category: string;
  priceRange: { minMinor: string; maxMinor: string | null; currency: string } | null;
  supplier: { id: string; name: string; verificationStatus: string };
}
interface Category { slug: string; name: string }

function money(minor: string, currency: string) {
  // Minor units → display, using integer-safe BigInt division (no float arithmetic on stored values).
  const v = BigInt(minor);
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(v / 100n) + Number(v % 100n) / 100);
}

export function SearchView() {
  const params = useSearchParams();
  const router = useRouter();
  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const [draft, setDraft] = useState(q);
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => api<Category[]>('/catalog/categories') });
  const results = useQuery({
    queryKey: ['search', q, category],
    queryFn: () => api<Result[]>(`/catalog/search?${new URLSearchParams({ ...(q && { q }), ...(category && { category }) })}`),
  });

  const go = (next: { q?: string; category?: string }) => {
    const p = new URLSearchParams({ q, category, ...next });
    [...p.entries()].forEach(([k, v]) => !v && p.delete(k));
    router.push(`/search?${p}`);
  };

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-[-0.03em] md:text-4xl">Find suppliers and products</h1>
      <p className="mt-2 text-muted-foreground">Search by product, supplier name or HS code. Typos are forgiven.</p>
      <form role="search" className="mt-8 grid gap-3 md:grid-cols-[1fr_240px_auto]" onSubmit={(e) => { e.preventDefault(); go({ q: draft.trim() }); }}>
        <label htmlFor="q" className="sr-only">Search</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="q" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. organic cotton towels, 630260" className="pl-10" maxLength={120} />
        </div>
        <label htmlFor="category" className="sr-only">Category</label>
        <Select id="category" value={category} onChange={(e) => go({ category: e.target.value })}>
          <option value="">All industries</option>
          {categories.data?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </Select>
        <Button type="submit" size="lg">Search</Button>
      </form>

      <div className="mt-10" aria-live="polite">
        {results.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-40" />)}</div>
        ) : results.isError ? (
          <p className="text-[var(--color-danger-500)]">Search is temporarily unavailable. Please try again.</p>
        ) : results.data && results.data.length === 0 ? (
          <div className="rounded-[var(--radius-xl)] border border-dashed border-border p-10 text-center">
            <p className="font-medium">No published listings match yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">Try a broader term, or post a request for quotation so suppliers can come to you.</p>
            <Button asChild className="mt-5" variant="secondary"><Link href="/register?intent=buyer">Create a buyer account</Link></Button>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">{results.data?.length} result{results.data?.length === 1 ? '' : 's'}</p>
            <ul className="grid gap-4 md:grid-cols-2">
              {results.data?.map((r) => (
                <li key={r.id} className="rounded-[var(--radius-xl)] border border-border bg-card p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{r.category}</Badge>
                    {r.sponsored && <Badge tone="warning">Sponsored</Badge>}
                    {r.name.startsWith('[Demo]') && <DemoBadge />}
                  </div>
                  <h2 className="mt-3 text-lg font-semibold tracking-tight">{r.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{r.supplier.name}</p>
                  <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                    <div><dt className="text-muted-foreground">MOQ</dt><dd className="font-medium">{Number(r.moq).toLocaleString()} {r.moqUnit}</dd></div>
                    <div><dt className="text-muted-foreground">Indicative price</dt><dd className="font-medium">{r.priceRange ? `${money(r.priceRange.minMinor, r.priceRange.currency)}–${r.priceRange.maxMinor ? money(r.priceRange.maxMinor, r.priceRange.currency) : ''}` : 'On request'}</dd></div>
                    <div><dt className="text-muted-foreground">HS code</dt><dd className="font-medium tabular-nums">{r.hsCode ?? '—'}</dd></div>
                  </dl>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{r.origin ?? 'India'}</span>
                    <span className="flex items-center gap-1"><ShieldCheck className="size-3.5" aria-hidden />{r.supplier.verificationStatus === 'VERIFIED' ? 'Business verified' : 'Not yet verified'}</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
