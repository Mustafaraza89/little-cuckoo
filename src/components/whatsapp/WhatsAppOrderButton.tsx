'use client';

import React, { useState } from 'react';
import { MessageCircle, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { trackGaEvent } from '@/lib/analytics';

interface WhatsAppItemInput {
  variantId: string;
  sku: string;
  quantity: number;
  title?: string;
  price?: number;
}

interface WhatsAppOrderButtonProps {
  items: WhatsAppItemInput[];
  couponCode?: string | null;
  sourceMode: 'PRODUCT' | 'CART';
  productUrl?: string;
  customerName?: string;
  phone?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export default function WhatsAppOrderButton({
  items,
  couponCode,
  sourceMode,
  productUrl,
  customerName,
  phone,
  label = 'Order via WhatsApp',
  disabled = false,
  className = '',
}: WhatsAppOrderButtonProps) {
  const settings = useStoreSettings();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orderRef, setOrderRef] = useState('');

  if (!settings.whatsapp.enableOrdering || !settings.whatsapp.businessPhone) {
    return null;
  }

  if (sourceMode === 'PRODUCT' && !settings.whatsapp.showProductButton) return null;
  if (sourceMode === 'CART' && !settings.whatsapp.showCartButton) return null;

  const handleClick = async () => {
    if (disabled || loading || items.length === 0) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/orders/whatsapp-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            variantId: i.variantId,
            sku: i.sku,
            quantity: i.quantity,
          })),
          couponCode,
          sourceMode,
          productUrl:
            productUrl ||
            (typeof window !== 'undefined' ? window.location.href : ''),
          customerName,
          phone,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Unable to start WhatsApp order');
      }

      setOrderRef(data.orderNumber);

      trackGaEvent('whatsapp_order_click', {
        source_mode: sourceMode,
        item_count: items.length,
        order_ref: data.orderNumber,
      });

      window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setError(err.message || 'Unable to create WhatsApp order request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-1.5 w-full">
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || loading || items.length === 0}
        className={`w-full py-3 px-5 rounded-2xl border-2 border-emerald-500/40 bg-emerald-50 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-emerald-800 disabled:opacity-50 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${className}`}
      >
        {loading ? (
          <>
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>Preparing WhatsApp Order...</span>
          </>
        ) : (
          <>
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </>
        )}
      </button>

      {error && (
        <p className="text-[11px] text-rose-600 flex items-center gap-1 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {orderRef && !error && (
        <p className="text-[11px] text-emerald-700 flex items-center gap-1 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>WhatsApp order ref created: <strong>{orderRef}</strong></span>
        </p>
      )}
    </div>
  );
}
