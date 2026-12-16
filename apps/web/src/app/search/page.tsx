import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { SearchView } from './search-view';

export const metadata: Metadata = { title: 'Find suppliers and products' };

export default function SearchPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="container-page min-h-[70dvh] pt-28 pb-24">
        <Suspense>
          <SearchView />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
