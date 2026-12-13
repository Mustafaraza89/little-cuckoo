'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { buildWhatsAppClickToChatUrl } from '@/lib/whatsapp';
import { trackGaEvent } from '@/lib/analytics';

export default function FloatingWhatsAppButton() {
  const pathname = usePathname();
  const { isOpen: isCartOpen } = useCart();
  const settings = useStoreSettings();
  const wa = settings.whatsapp;

  // Hide on admin, cart, checkout, order-success, or when cart drawer is open
  const isHiddenRoute =
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/checkout') ||
    pathname?.startsWith('/cart') ||
    pathname?.startsWith('/order-success');

  if (!wa.enableSupport || !wa.showFloatingButton || !wa.businessPhone || isCartOpen || isHiddenRoute) {
    return null;
  }

  const href = buildWhatsAppClickToChatUrl(
    wa.countryCode,
    wa.businessPhone,
    wa.defaultSupportMessage
  );

  // On product pages on mobile, raise slightly above sticky Add-to-Bag bar
  const isProductPage = pathname?.startsWith('/product/');

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat on WhatsApp with ${wa.displayName}`}
      onClick={() => {
        trackGaEvent('whatsapp_support_click', {
          page_path: pathname,
        });
      }}
      className={`fixed right-4 sm:right-6 z-30 inline-flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3 shadow-lift border-2 border-white transition-all hover:-translate-y-0.5 active:scale-95 ${
        isProductPage
          ? 'bottom-20 sm:bottom-6'
          : 'bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-6'
      }`}
    >
      <MessageCircle className="w-5 h-5 fill-white/15 shrink-0" />
      <span className="hidden sm:inline text-xs font-bold tracking-wide">
        WhatsApp Care
      </span>
    </a>
  );
}
