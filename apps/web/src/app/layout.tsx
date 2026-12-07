import { createT } from '@garago/shared';
import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { BottomNav } from '@/components/bottom-nav';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { Providers } from '@/components/providers';
import { TELEGRAM_BOOT_SCRIPT } from '@/lib/constants';
import { getLang, hasLangCookie } from '@/lib/server';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = createT(await getLang());
  return {
    title: { default: `Garago — ${t('app.tagline')}`, template: '%s · Garago' },
    description: t('home.heroSubtitle'),
    applicationName: 'Garago',
    manifest: '/manifest.webmanifest',
    openGraph: { siteName: 'Garago', type: 'website', title: 'Garago', description: t('app.tagline') },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await getLang();
  const chosen = await hasLangCookie();
  return (
    // The boot script may add data-tg before hydration.
    <html lang={lang} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <Script id="telegram-boot" strategy="beforeInteractive">
          {TELEGRAM_BOOT_SCRIPT}
        </Script>
        <Providers lang={lang} chosen={chosen}>
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 sm:px-6 sm:pt-6 md:pb-12">{children}</main>
          <Footer />
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
