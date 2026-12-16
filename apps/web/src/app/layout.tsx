import '@fontsource-variable/inter';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { Providers } from '@/components/providers';
import { loadI18n } from '@/lib/i18n/server';

export const metadata: Metadata = {
  title: { default: 'TradeBridge Global: Connecting Indian Businesses to Global Opportunities', template: '%s · TradeBridge Global' },
  description: 'A trusted B2B marketplace connecting international buyers with verified Indian manufacturers, suppliers and exporters.',
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafaf8' },
    { media: '(prefers-color-scheme: dark)', color: '#060f22' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const { locale, messages } = await loadI18n();
  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
          Skip to content
        </a>
        <Providers nonce={nonce} locale={locale} messages={messages}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
