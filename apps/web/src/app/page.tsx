import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Hero } from '@/components/landing/hero';
import { Stats } from '@/components/landing/stats';
import { Advantages, Categories, Faq, Featured, FinalCta, HowItWorks, Opportunities, Pricing, RoutesIntro, Verification } from '@/components/landing/sections';

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <Hero />
        <Stats />
        <RoutesIntro />
        <Featured />
        <Categories />
        <HowItWorks />
        <Verification />
        <Opportunities />
        <Advantages />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
