import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { BRAND } from '@/lib/constants';
import { getStoreSettings } from '@/lib/site-config';
import { formatDate, formatPrice } from '@/lib/utils';
import PrintInvoiceButton from '@/components/ui/PrintInvoiceButton';

export const revalidate = 0;

export default async function AdminOrderInvoicePage({
  params,
  searchParams,
}: {
  params: { orderNumber: string };
  searchParams?: { format?: string };
}) {
  const order = await prisma.order.findFirst({
    where: {
      OR: [{ orderNumber: params.orderNumber }, { id: params.orderNumber }],
    },
    include: {
      items: true,
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!order) {
    notFound();
  }

  const settings = await getStoreSettings();
  const isReceipt = searchParams?.format === 'receipt';
  const addr = (() => {
    try {
      return JSON.parse(order.shippingAddress || '{}');
    } catch {
      return {};
    }
  })();

  const balance = Math.max(0, Math.round(((order.totalAmount || 0) - (order.amountPaid || 0)) * 100) / 100);

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Toolbar (hidden in print) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-cocoa-500/10 shadow-soft text-xs">
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/orders/${order.orderNumber}`}
            className="px-3.5 py-2 rounded-xl border border-cocoa-500/20 font-bold text-charcoal-700 hover:bg-vanilla-100"
          >
            ← Back to Order
          </Link>
          <Link
            href={`/admin/orders/${order.orderNumber}/invoice`}
            className={`px-3.5 py-2 rounded-xl font-bold ${!isReceipt ? 'bg-charcoal-700 text-white' : 'bg-vanilla-100 text-charcoal-700'}`}
          >
            A4 Tax Invoice
          </Link>
          <Link
            href={`/admin/orders/${order.orderNumber}/invoice?format=receipt`}
            className={`px-3.5 py-2 rounded-xl font-bold ${isReceipt ? 'bg-charcoal-700 text-white' : 'bg-vanilla-100 text-charcoal-700'}`}
          >
            80mm Shop Receipt
          </Link>
        </div>
        <PrintInvoiceButton />
      </div>

      {/* Printable Invoice / Receipt Sheet */}
      <div
        className={`bg-white border border-cocoa-500/15 shadow-soft mx-auto print:shadow-none print:border-0 ${
          isReceipt ? 'max-w-[340px] p-5 text-[11px] font-mono rounded-2xl' : 'p-8 sm:p-10 text-xs rounded-3xl'
        }`}
      >
        {/* Header */}
        <div className={`border-b border-cocoa-500/15 pb-4 mb-4 ${isReceipt ? 'text-center' : 'flex flex-wrap justify-between gap-4'}`}>
          <div>
            <h1 className="font-serif text-xl sm:text-2xl text-charcoal-700 font-bold">{BRAND.name}</h1>
            <p className="font-semibold text-cocoa-700">{settings.brand.legalName}</p>
            <p className="text-cocoa-500">
              {settings.brand.addressLine1}, {settings.brand.addressRoad}
            </p>
            <p className="text-cocoa-500">
              {settings.brand.city}, {settings.brand.state} - {settings.brand.pincode}
            </p>
            <p className="text-cocoa-600 mt-1">
              GSTIN: <strong>{settings.brand.gstin}</strong> • UDYAM: {settings.brand.udyam}
            </p>
            <p className="text-cocoa-500">
              Phone: {settings.general.supportPhone} • {settings.general.supportEmail}
            </p>
          </div>
          <div className={isReceipt ? 'mt-3 pt-2 border-t border-dashed border-cocoa-500/20' : 'text-right'}>
            <p className="uppercase tracking-widest text-[10px] font-bold text-strawberry-600">Tax Invoice / Receipt</p>
            <p className="font-mono font-bold text-sm text-charcoal-700 mt-0.5">{order.invoiceNumber || order.orderNumber}</p>
            <p className="text-cocoa-500">Order Ref: {order.orderNumber}</p>
            <p className="text-cocoa-500">Channel: {order.orderSource}</p>
            <p className="text-cocoa-500">Date: {formatDate(order.createdAt)}</p>
          </div>
        </div>

        {/* Customer Block */}
        <div className="mb-4 pb-3 border-b border-cocoa-500/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider font-bold text-cocoa-400">Billed / Shipped To</p>
            <p className="font-bold text-charcoal-700">{order.customerName}</p>
            <p className="text-cocoa-600">Mobile: {order.phone}</p>
            {order.guestEmail && <p className="text-cocoa-500">{order.guestEmail}</p>}
          </div>
          <div className={isReceipt ? '' : 'sm:text-right'}>
            <p className="text-[10px] uppercase tracking-wider font-bold text-cocoa-400">Delivery Address &amp; Fulfillment</p>
            <p className="text-cocoa-600">
              {[addr.street, addr.apartment, addr.city, addr.state, addr.postalCode].filter(Boolean).join(', ')}
            </p>
            <p className="text-cocoa-500">Fulfillment: {(order.fulfillmentType || 'COURIER_SHIPPING').replace(/_/g, ' ')}</p>
          </div>
        </div>

        {/* Line Items */}
        <table className="w-full text-left border-collapse mb-4">
          <thead>
            <tr className="border-b border-cocoa-500/20 text-[10px] uppercase text-cocoa-500">
              <th className="py-2">Product &amp; SKU</th>
              <th className="py-2 text-center">Qty</th>
              <th className="py-2 text-right">Rate</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cocoa-500/10">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2 pr-2">
                  <p className="font-semibold text-charcoal-700">{item.productTitle}</p>
                  <p className="text-[10px] text-cocoa-500">{item.variantTitle} • SKU: {item.sku}</p>
                </td>
                <td className="py-2 text-center">{item.quantity}</td>
                <td className="py-2 text-right">{formatPrice(item.unitPrice)}</td>
                <td className="py-2 text-right font-semibold text-charcoal-700">{formatPrice(item.totalPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="border-t border-cocoa-500/20 pt-3 space-y-1">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-700"><span>Discounts</span><span>-{formatPrice(order.discount)}</span></div>
          )}
          <div className="flex justify-between"><span>Shipping</span><span>{order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}</span></div>
          <div className="flex justify-between text-[11px] text-cocoa-500">
            <span>Included GST ({settings.shippingTax.defaultGstPercent || 5}% • HSN {settings.shippingTax.defaultHsnCode})</span>
            <span>{formatPrice(order.taxAmount)}</span>
          </div>
          <div className="flex justify-between text-sm font-bold text-charcoal-700 pt-2 border-t border-cocoa-500/15">
            <span>Grand Total</span>
            <span>{formatPrice(order.totalAmount)}</span>
          </div>
          <div className="flex justify-between text-emerald-700 font-semibold">
            <span>Amount Paid ({order.paymentMethod})</span>
            <span>{formatPrice(order.amountPaid)}</span>
          </div>
          <div className="flex justify-between font-bold text-rose-600">
            <span>Outstanding Balance</span>
            <span>{formatPrice(balance)}</span>
          </div>
        </div>

        <p className="text-center text-[10px] text-cocoa-400 mt-6 pt-3 border-t border-dashed border-cocoa-500/15">
          Thank you for choosing {BRAND.name} • {BRAND.tagline}. Computer-generated invoice ({order.paymentStatus}).
        </p>
      </div>
    </div>
  );
}
