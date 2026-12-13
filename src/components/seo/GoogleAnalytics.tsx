'use client';

import React, { useEffect, useState } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

interface GoogleAnalyticsProps {
  measurementId: string;
  enabled: boolean;
  consentRequired: boolean;
}

export default function GoogleAnalytics({
  measurementId,
  enabled,
  consentRequired,
}: GoogleAnalyticsProps) {
  const pathname = usePathname();
  const [consentState, setConsentState] = useState<'granted' | 'denied' | 'unset'>('unset');
  const [isLocalHost, setIsLocalHost] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsLocalHost(
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    );
    const stored = window.localStorage.getItem('lc_analytics_consent');
    if (stored === 'granted' || stored === 'denied') {
      setConsentState(stored);
    } else if (!consentRequired) {
      setConsentState('granted');
    }
  }, [consentRequired]);

  useEffect(() => {
    if (!enabled || !measurementId || isLocalHost) return;
    if (consentState !== 'granted') return;
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', 'page_view', {
        page_path: pathname,
      });
    }
  }, [pathname, enabled, measurementId, consentState, isLocalHost]);

  const handleConsent = (choice: 'granted' | 'denied') => {
    setConsentState(choice);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('lc_analytics_consent', choice);
      if (typeof window.gtag === 'function') {
        window.gtag('consent', 'update', {
          analytics_storage: choice,
        });
      }
    }
  };

  const validGaId = /^G-[A-Z0-9]+$/i.test(measurementId || '');
  const isAdminRoute = Boolean(pathname?.startsWith('/admin'));
  const shouldLoadScript = enabled && validGaId && !isLocalHost && !isAdminRoute && consentState === 'granted';

  return (
    <>
      {shouldLoadScript && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
            strategy="afterInteractive"
          />
          <Script id="lc-ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              gtag('config', '${measurementId}', { send_page_view: true, anonymize_ip: true });
            `}
          </Script>
        </>
      )}

      {/* Privacy Consent Banner (only when GA4 configured and consent unset on non-admin routes) */}
      {enabled && validGaId && consentRequired && consentState === 'unset' && !pathname?.startsWith('/admin') && (
        <div className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-40 p-4 rounded-3xl bg-white/95 backdrop-blur-md border border-cocoa-500/15 shadow-card text-xs text-charcoal-700 space-y-2.5">
          <p className="font-semibold">
            Little Cuckoo uses essential cookies &amp; optional analytics to improve baby shopping comfort.
          </p>
          <p className="text-[11px] text-cocoa-500">
            See our <Link href="/cookie-policy" className="underline text-strawberry-600 font-semibold">Cookie Policy</Link> &amp; <Link href="/privacy-policy" className="underline text-strawberry-600 font-semibold">Privacy Policy</Link>.
          </p>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleConsent('granted')}
              className="px-4 py-1.5 rounded-full bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold text-xs transition-colors cursor-pointer"
            >
              Accept Analytics
            </button>
            <button
              type="button"
              onClick={() => handleConsent('denied')}
              className="px-4 py-1.5 rounded-full bg-vanilla-200 hover:bg-vanilla-300 text-charcoal-700 font-semibold text-xs transition-colors cursor-pointer"
            >
              Essential Only
            </button>
          </div>
        </div>
      )}
    </>
  );
}
