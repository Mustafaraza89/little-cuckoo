import type { Metadata } from 'next';
import './globals.css';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import { StoreSettingsProvider } from '@/context/StoreSettingsContext';
import AppShell from '@/components/layout/AppShell';
import GoogleAnalytics from '@/components/seo/GoogleAnalytics';
import { getSiteUrl, getStoreSettings } from '@/lib/site-config';
import { buildOrganizationJsonLd, resolveAbsoluteImageUrl } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = getSiteUrl();
  const settings = await getStoreSettings();
  const isStaging = process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production';
  const allowIndex = !isStaging && settings.seo.allowIndexing !== false;

  const ogImage = resolveAbsoluteImageUrl(settings.seo.defaultOgImage || '/opengraph-image');

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: settings.seo.defaultTitle || 'Little Cuckoo | Premium Baby Clothing & Newborn Essentials',
      template: settings.seo.titleTemplate || '%s | Little Cuckoo',
    },
    description: settings.seo.defaultDescription,
    keywords: settings.seo.defaultKeywords
      ? settings.seo.defaultKeywords.split(',').map((k) => k.trim())
      : ['organic baby clothing', 'newborn essentials', 'Little Cuckoo'],
    themeColor: '#FFF8ED',
    authors: [{ name: settings.brand.legalName, url: siteUrl }],
    creator: `${settings.brand.legalName}, ${settings.brand.city}`,
    publisher: settings.general.siteName,
    robots: allowIndex
      ? { index: true, follow: true }
      : { index: false, follow: false },
    verification: settings.searchConsole.googleSiteVerification
      ? { google: settings.searchConsole.googleSiteVerification }
      : undefined,
    openGraph: {
      title: settings.seo.defaultTitle,
      description: settings.seo.defaultDescription,
      url: siteUrl,
      siteName: settings.general.siteName,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `${settings.general.siteName} — ${settings.general.tagline}`,
        },
      ],
      locale: 'en_IN',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: settings.seo.defaultTitle,
      description: settings.seo.defaultDescription,
      images: [ogImage],
    },
    icons: {
      icon: '/favicon.svg',
      shortcut: '/favicon.svg',
      apple: '/favicon.svg',
    },
    manifest: '/manifest.json',
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getStoreSettings();
  const orgJsonLd = buildOrganizationJsonLd();

  return (
    <html lang="en">
      <body className="antialiased bg-vanilla-100 text-charcoal-700">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <StoreSettingsProvider settings={settings}>
          <CartProvider>
            <WishlistProvider>
              <AppShell>{children}</AppShell>
            </WishlistProvider>
          </CartProvider>
        </StoreSettingsProvider>
        <GoogleAnalytics
          measurementId={settings.analytics.gaMeasurementId || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || ''}
          enabled={Boolean(settings.analytics.gaEnabled && process.env.GA_ENABLED === 'true')}
          consentRequired={settings.analytics.consentRequired}
        />
      </body>
    </html>
  );
}
