'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Truck,
  MapPin,
  ArrowRight,
  ShieldCheck,
  MessageCircle,
  Printer,
  Search,
} from 'lucide-react';
import { formatPrice, formatDate } from '@/lib/utils';
import { useStoreSettings } from '@/context/StoreSettingsContext';

interface BrandInfo {
  name: string;
  tagline: string;
  legalName: string;
  gstin: string;
  udyam: string;
  phone: string;
  email: string;
  addressLine: string;
}

export default function OrderSuccessClient({
  initialOrder,
  orderNumber,
  brand,
}: {
  initialOrder: any | null;
  orderNumber: string;
  brand: BrandInfo;
}) {
  const settings = useStoreSettings();
  const [order, setOrder] = useState<any | null>(initialOrder);
  const [loading, setLoading] = useState(!initialOrder);

  useEffect(() => {
    if (order) return;
    let active = true;

    async function hydrateOrder() {
      // 1. Check browser sessionStorage snapshot first (covers serverless /tmp lambda isolation)
      try {
        const cached = window.sessionStorage.getItem(`lc_last_order_${orderNumber}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && active) {
            setOrder(parsed);
            setLoading(false);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }

      // 2. Retry live API fetch as secondary lookup
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}`);
        const data = await res.json();
        if (res.ok && data.success && data.order && active) {
          setOrder(data.order);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }

    hydrateOrder();
    return () => {
      active = false;
    };
  }, [order, orderNumber]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-strawberry-400 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-cocoa-500">Loading your order bill &amp; confirmation...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-vanilla-200 text-charcoal-700 flex items-center justify-center mx-auto">
          <Search className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl text-charcoal-700">Order Receipt Not Found Locally</h1>
        <p className="text-xs text-cocoa-500">
          We could not retrieve order <span className="font-mono font-bold">{orderNumber}</span> from this session.
          If you placed it recently, track it using your order number or contact us on WhatsApp.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            href="/track-order"
            className="py-2.5 px-5 rounded-full bg-strawberry-400 text-white text-xs font-bold shadow-pill"
          >
            Track Order
          </Link>
          <Link
            href="/shop"
            className="py-2.5 px-5 rounded-full bg-white border border-cocoa-500/20 text-charcoal-700 text-xs font-bold"
          >
            Explore Shop
          </Link>
        </div>
      </div>
    );
  }

  let shippingAddress: any = {};
  try {
    shippingAddress =
      typeof order.shippingAddress === 'string'
        ? JSON.parse(order.shippingAddress)
        : order.shippingAddress || {};
  } catch {
    shippingAddress = {};
  }

  const isTemporaryPending =
    order.paymentMethod === 'TEMPORARY_PENDING' ||
    order.paymentStatus === 'PAYMENT_PENDING' ||
    order.orderSource === 'WHATSAPP';

  const balanceDue = Math.max(
    0,
    Math.round(((order.totalAmount || 0) - (order.amountPaid || 0)) * 100) / 100
  );

  const cleanWaPhone = (settings?.whatsapp?.businessPhone || brand.phone || '9824951223').replace(/[^\d]/g, '');
  const cleanWaCc = (settings?.whatsapp?.countryCode || '91').replace(/[^\d]/g, '');
  const fullWa = cleanWaPhone.startsWith(cleanWaCc) ? cleanWaPhone : `${cleanWaCc}${cleanWaPhone}`;
  const waConfirmMsg = `Hello ${brand.name}! Confirming my temporary/pending order ${order.orderNumber} (Total: ${formatPrice(order.totalAmount)}). Please share payment/delivery details.`;
  const waConfirmHref = `https://wa.me/${fullWa}?text=${encodeURIComponent(waConfirmMsg)}`;

  return (
    <>
      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body {
            background: #ffffff !important;
          }
        }
      `}</style>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-4 print:p-0 print:m-0 print:space-y-3">
        {/* Compact Single-Page Thank You Header */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-cocoa-500/15 shadow-soft print:shadow-none print:border print:border-stone-300 print:rounded-xl print:p-4 space-y-4 print:space-y-3">
          {/* Thank You + Brand Top Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-cocoa-500/10 print:pb-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  isTemporaryPending
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-emerald-600'
                }`}
              >
                {isTemporaryPending ? (
                  <Clock className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-strawberry-500 block">
                  {isTemporaryPending
                    ? 'Temporary Order Confirmation • Payment Pending'
                    : 'Order Successfully Confirmed'}
                </span>
                <h1 className="font-serif text-xl sm:text-2xl text-charcoal-700 print:text-lg">
                  Thank you, {order.customerName}!
                </h1>
                <p className="text-[11px] text-cocoa-500">
                  {isTemporaryPending
                    ? 'Online payment gateway is pending setup — your temporary order bill is saved below. Complete confirmation via WhatsApp or Pay on Delivery.'
                    : 'Your order is confirmed for dispatch from our Rajkot facility.'}
                </p>
              </div>
            </div>

            <div className="sm:text-right text-[11px] shrink-0">
              <p className="font-serif text-base font-bold text-charcoal-700">{brand.name}</p>
              <p className="text-cocoa-500">{brand.legalName}</p>
              <p className="font-mono text-cocoa-600">GSTIN: {brand.gstin}</p>
            </div>
          </div>

          {/* 4-Column Metadata Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-3 border-b border-cocoa-500/10 text-xs print:pb-2">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-cocoa-400 block">Order Reference</span>
              <p className="font-mono font-bold text-charcoal-700">{order.orderNumber}</p>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-cocoa-400 block">Tax Invoice #</span>
              <p className="font-mono font-semibold text-cocoa-700">
                {order.invoiceNumber || `INV-${order.orderNumber}`}
              </p>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-cocoa-400 block">Order Date</span>
              <p className="font-semibold text-charcoal-700">{formatDate(order.createdAt || new Date())}</p>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-cocoa-400 block">Payment Mode</span>
              <span
                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  order.paymentStatus === 'PAID'
                    ? 'bg-emerald-100 text-emerald-800'
                    : isTemporaryPending
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-sky-100 text-sky-800'
                }`}
              >
                {order.paymentMethod === 'TEMPORARY_PENDING'
                  ? 'TEMP / PAYMENT PENDING'
                  : `${order.paymentMethod} • ${order.paymentStatus || 'UNPAID'}`}
              </span>
            </div>
          </div>

          {/* Compact Courier Progress Strip */}
          <div className="bg-vanilla-100/80 px-3.5 py-2.5 rounded-2xl border border-cocoa-500/10 flex flex-wrap items-center justify-between gap-2 text-[11px] print:py-2">
            <span className="flex items-center gap-1.5 font-bold text-charcoal-700">
              <Truck className="w-3.5 h-3.5 text-strawberry-500" />
              <span>Courier: {order.courierName || 'Delhivery Express'}</span>
            </span>
            <span className="text-cocoa-600">
              Tracking: {order.trackingNumber || 'Assigned after packing'}
            </span>
          </div>

          {/* Single-Page Bill Itemized Table */}
          <div>
            <h2 className="font-serif text-sm font-bold text-charcoal-700 mb-2">
              Order Bill &amp; Tax Summary ({order.items?.length || 0} Item{(order.items?.length || 0) === 1 ? '' : 's'})
            </h2>
            <div className="overflow-x-auto border border-cocoa-500/10 rounded-2xl print:rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-vanilla-100/80 text-[10px] uppercase tracking-wider text-cocoa-600 font-bold border-b border-cocoa-500/10">
                  <tr>
                    <th className="py-2 px-3">Product &amp; Variant</th>
                    <th className="py-2 px-2">SKU</th>
                    <th className="py-2 px-2 text-center">Qty</th>
                    <th className="py-2 px-2 text-right">Rate</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cocoa-500/10">
                  {(order.items || []).map((item: any, idx: number) => (
                    <tr key={item.id || idx}>
                      <td className="py-2 px-3">
                        <p className="font-semibold text-charcoal-700">{item.productTitle}</p>
                        <p className="text-[10px] text-cocoa-500">{item.variantTitle}</p>
                      </td>
                      <td className="py-2 px-2 font-mono text-[10px] text-cocoa-500">{item.sku}</td>
                      <td className="py-2 px-2 text-center font-semibold">{item.quantity}</td>
                      <td className="py-2 px-2 text-right">{formatPrice(item.unitPrice)}</td>
                      <td className="py-2 px-3 text-right font-bold text-charcoal-700">
                        {formatPrice(item.totalPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Compact Bill Totals + Dual Address/Legal Footer (fits comfortably on 1 page) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 items-start">
            <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
              <div className="p-3 rounded-2xl bg-vanilla-50 border border-cocoa-500/10 space-y-0.5 print:rounded-lg">
                <h3 className="font-bold text-charcoal-700 flex items-center gap-1 mb-1">
                  <MapPin className="w-3 h-3 text-strawberry-500" />
                  <span>Shipping Destination</span>
                </h3>
                <p className="font-semibold text-charcoal-700">
                  {shippingAddress.fullName || order.customerName}
                </p>
                {shippingAddress.street && (
                  <p className="text-cocoa-600">
                    {shippingAddress.street}
                    {shippingAddress.apartment ? `, ${shippingAddress.apartment}` : ''}
                  </p>
                )}
                <p className="text-cocoa-600">
                  {[shippingAddress.city, shippingAddress.state, shippingAddress.postalCode]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                <p className="text-cocoa-500">Phone: {order.phone}</p>
              </div>

              <div className="p-3 rounded-2xl bg-vanilla-50 border border-cocoa-500/10 space-y-0.5 print:rounded-lg">
                <h3 className="font-bold text-charcoal-700 flex items-center gap-1 mb-1">
                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                  <span>Manufacturer &amp; Tax Info</span>
                </h3>
                <p className="font-semibold text-charcoal-700">{brand.legalName}</p>
                <p className="text-cocoa-600 font-mono">GSTIN: {brand.gstin}</p>
                <p className="text-cocoa-600 font-mono">UDYAM: {brand.udyam}</p>
                <p className="text-cocoa-500">{brand.addressLine}</p>
              </div>
            </div>

            <div className="md:col-span-5 p-3.5 rounded-2xl bg-vanilla-50 border border-cocoa-500/10 space-y-1 text-xs print:rounded-lg">
              <div className="flex justify-between text-cocoa-600">
                <span>Subtotal</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Discounts</span>
                  <span>-{formatPrice(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-cocoa-600">
                <span>Shipping</span>
                <span>{order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-cocoa-400">
                <span>Included 5% GST (HSN 6111)</span>
                <span>{formatPrice(order.taxAmount)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-charcoal-700 pt-1.5 border-t border-cocoa-500/10">
                <span>Grand Total</span>
                <span className="text-strawberry-500 text-base">{formatPrice(order.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-[11px] font-semibold">
                <span className="text-emerald-700">Paid: {formatPrice(order.amountPaid || 0)}</span>
                <span className={balanceDue > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                  Balance: {formatPrice(balanceDue)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-center text-[10px] text-cocoa-400 pt-2 border-t border-dashed border-cocoa-500/15">
            Thank you for choosing {brand.name} • {brand.tagline}. Support: {brand.phone} | {brand.email}
          </p>
        </div>

        {/* Action Buttons (Hidden when printing 1-page bill) */}
        <div className="flex flex-wrap items-center justify-center gap-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 py-2.5 px-5 rounded-full bg-charcoal-700 hover:bg-charcoal-800 text-white font-bold text-xs shadow-soft cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save Single-Page Bill</span>
          </button>

          {isTemporaryPending && (
            <a
              href={waConfirmHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 py-2.5 px-5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-soft"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Confirm / Pay on WhatsApp</span>
            </a>
          )}

          <Link
            href="/shop"
            className="py-2.5 px-6 rounded-full bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold text-xs shadow-pill transition-colors inline-flex items-center gap-2"
          >
            <span>Continue Shopping</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </>
  );
}
