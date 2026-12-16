import '@fontsource-variable/inter';
import './globals.css';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Providers } from '@/components/providers';

export const metadata: Metadata = { title: { default: 'TradeBridge Admin', template: '%s · TradeBridge Admin' }, robots: { index: false, follow: false }, icons: { icon: '/icon.svg' } };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh">
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
