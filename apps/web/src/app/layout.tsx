import { createT } from '@avgo/shared';
import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { AppBanner } from '@/components/app-banner';
import { BottomNav } from '@/components/bottom-nav';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { Providers } from '@/components/providers';
import { TELEGRAM_BOOT_SCRIPT } from '@/lib/constants';
import { getLang, hasLangCookie, publicUrl } from '@/lib/server';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = createT(await getLang());
  return {
    // Link previews (Telegram, social networks) need absolute image addresses: photos are stored as /uploads/….
    metadataBase: new URL(publicUrl()),
    title: { default: `AVGO — ${t('app.tagline')}`, template: '%s · AVGO' },
    description: t('home.heroSubtitle'),
    applicationName: 'AVGO',
    manifest: '/manifest.webmanifest',
    openGraph: { siteName: 'AVGO', type: 'website', title: 'AVGO', description: t('app.tagline') },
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
          <AppBanner />
          <Header />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 sm:px-6 sm:pt-6 md:pb-12">{children}</main>
          <Footer />
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
