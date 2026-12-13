'use client';

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

export type GaEcommerceItem = {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_variant?: string;
  price: number;
  quantity?: number;
};

function canTrack(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return false;
  }
  const consent = window.localStorage.getItem('lc_analytics_consent');
  if (consent === 'denied') return false;
  return typeof window.gtag === 'function';
}

export function trackGaEvent(eventName: string, params: Record<string, any> = {}) {
  if (!canTrack()) return;

  // Strip accidental PII keys before dispatch
  const sanitized: Record<string, any> = {};
  const blockedKeys = ['email', 'phone', 'mobile', 'otp', 'password', 'address', 'customerName'];
  for (const [k, v] of Object.entries(params)) {
    if (!blockedKeys.includes(k)) {
      sanitized[k] = v;
    }
  }

  window.gtag?.('event', eventName, sanitized);
}

export function trackPurchaseOnce(transactionId: string, value: number, items: GaEcommerceItem[], tax = 0, shipping = 0) {
  if (!canTrack() || !transactionId) return;
  const dedupeKey = `lc_ga_tx_${transactionId}`;
  if (window.sessionStorage.getItem(dedupeKey)) return;

  window.sessionStorage.setItem(dedupeKey, '1');
  window.gtag?.('event', 'purchase', {
    transaction_id: transactionId,
    currency: 'INR',
    value,
    tax,
    shipping,
    items,
  });
}
