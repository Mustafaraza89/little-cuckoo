'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  AlertCircle,
  MessageCircle,
  Phone,
  Store,
  Globe,
  ClipboardList,
  Search,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import { formatPrice, formatDate } from '@/lib/utils';

const SOURCE_STYLE: Record<string, { label: string; cls: string; icon: React.ComponentType<any> }> = {
  WEBSITE: { label: 'Website', cls: 'bg-sky-50 text-sky-700 border-sky-200', icon: Globe },
  WHATSAPP: { label: 'WhatsApp', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: MessageCircle },
  PHONE_CALL: { label: 'Phone Call', cls: 'bg-purple-50 text-purple-700 border-purple-200', icon: Phone },
  WALK_IN: { label: 'Walk-in', cls: 'bg-orange-50 text-orange-700 border-orange-200', icon: Store },
  MANUAL_ADMIN: { label: 'Manual', cls: 'bg-stone-100 text-charcoal-700 border-stone-200', icon: ClipboardList },
};

const PAYMENT_STYLE: Record<string, string> = {
  PAID: 'bg-emerald-50 text-emerald-700',
  PARTIALLY_PAID: 'bg-amber-50 text-amber-800',
  UNPAID: 'bg-rose-50 text-rose-700',
  PAYMENT_PENDING: 'bg-amber-50 text-amber-700',
  PENDING: 'bg-amber-50 text-amber-700',
  FAILED: 'bg-rose-100 text-rose-800',
  REFUNDED: 'bg-stone-100 text-cocoa-600',
  PARTIALLY_REFUNDED: 'bg-stone-100 text-cocoa-700',
};

const STATUS_OPTIONS = [
  'ALL',
  'DRAFT',
  'PENDING_CONFIRMATION',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'RETURN_REQUESTED',
  'RETURNED',
];

export default function OrdersManagerClient({ initialOrders }: { initialOrders: any[] }) {
  const [orders, setOrders] = useState(initialOrders);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterSource, setFilterSource] = useState('ALL');
  const [filterPayment, setFilterPayment] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = orders.filter((o) => {
    const src = o.orderSource || 'WEBSITE';
    const matchSource = filterSource === 'ALL' || src === filterSource;

    const matchStatus =
      filterStatus === 'ALL'
        ? true
        : filterStatus === 'PENDING_CONFIRMATION'
        ? ['PENDING', 'PENDING_CONFIRMATION', 'REQUEST_CREATED', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT'].includes(o.status)
        : o.status === filterStatus;

    const matchPayment = filterPayment === 'ALL' || (o.paymentStatus || 'UNPAID') === filterPayment;

    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      (o.orderNumber || '').toLowerCase().includes(q) ||
      (o.invoiceNumber || '').toLowerCase().includes(q) ||
      (o.customerName || '').toLowerCase().includes(q) ||
      (o.phone || '').toLowerCase().includes(q);

    return matchSource && matchStatus && matchPayment && matchQuery;
  });

  const handleStatusChange = async (orderNumber: string, newStatus: string) => {
    setUpdatingId(orderNumber);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/orders/${orderNumber}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success && data.order) {
        setOrders((prev) => prev.map((o) => (o.orderNumber === orderNumber ? data.order : o)));
        setSuccessMsg(`Order ${orderNumber} updated to ${newStatus.replace(/_/g, ' ')}`);
        setTimeout(() => setSuccessMsg(''), 3500);
      } else {
        setErrorMsg(data.error || `Could not update ${orderNumber}`);
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Status update failed');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search + Quick Payment Filter */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-white p-4 rounded-3xl border border-cocoa-500/10 shadow-soft">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-cocoa-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order #, invoice #, customer name, or mobile..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-cocoa-500/20 text-xs focus:outline-none focus:border-strawberry-400"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <SlidersHorizontal className="w-3.5 h-3.5 text-cocoa-400" />
          <span className="font-bold text-cocoa-600">Payment:</span>
          <select
            value={filterPayment}
            onChange={(e) => setFilterPayment(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-cocoa-500/20 bg-white font-semibold text-charcoal-700"
          >
            <option value="ALL">All Payment States</option>
            <option value="PAID">Paid</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PAYMENT_PENDING">Payment Pending</option>
            <option value="REFUNDED">Refunded</option>
          </select>
          <span className="text-[11px] font-bold text-cocoa-400 px-2">
            {filtered.length} / {orders.length}
          </span>
        </div>
      </div>

      {/* Order Source Indicators */}
      <div className="flex flex-wrap gap-2 text-xs">
        {(['ALL', 'WEBSITE', 'WHATSAPP', 'PHONE_CALL', 'WALK_IN', 'MANUAL_ADMIN'] as const).map((src) => {
          const badge = SOURCE_STYLE[src];
          return (
            <button
              key={src}
              type="button"
              onClick={() => setFilterSource(src)}
              className={`px-3.5 py-1.5 rounded-full font-bold border transition-colors cursor-pointer ${
                filterSource === src
                  ? 'bg-charcoal-700 text-white border-charcoal-700'
                  : 'bg-white text-cocoa-700 border-cocoa-500/20 hover:border-charcoal-400'
              }`}
            >
              {src === 'ALL' ? 'All Channels' : badge?.label || src}
            </button>
          );
        })}
      </div>

      {/* Status Workflow Pills */}
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {STATUS_OPTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
              filterStatus === s
                ? 'bg-strawberry-400 text-white border-strawberry-400 shadow-xs'
                : 'bg-white text-cocoa-600 border-cocoa-500/15 hover:border-strawberry-300'
            }`}
          >
            {s === 'ALL' ? 'All Statuses' : s.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {successMsg && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white rounded-3xl border border-cocoa-500/10 shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-vanilla-100/70 text-cocoa-700 font-bold border-b border-cocoa-500/10">
              <tr>
                <th className="py-3 px-4">Order &amp; Channel</th>
                <th className="py-3 px-4">Customer &amp; Phone</th>
                <th className="py-3 px-4">Items / Fulfillment</th>
                <th className="py-3 px-4">Total / Paid</th>
                <th className="py-3 px-4">Workflow Status</th>
                <th className="py-3 px-4 text-right">Manage &amp; Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cocoa-500/10">
              {filtered.map((o) => {
                const srcInfo = SOURCE_STYLE[o.orderSource || 'WEBSITE'] || SOURCE_STYLE.MANUAL_ADMIN;
                const SrcIcon = srcInfo.icon;
                const balance = Math.max(0, Math.round(((o.totalAmount || 0) - (o.amountPaid || 0)) * 100) / 100);

                return (
                  <tr key={o.id} className="hover:bg-vanilla-50 transition-colors">
                    <td className="py-3 px-4">
                      <Link
                        href={`/admin/orders/${o.orderNumber}`}
                        className="font-mono font-bold text-strawberry-600 hover:underline block"
                      >
                        {o.orderNumber}
                      </Link>
                      <span className="text-[11px] text-cocoa-400 block">{formatDate(o.createdAt)}</span>
                      <span
                        className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${srcInfo.cls}`}
                      >
                        <SrcIcon className="w-3 h-3" />
                        {srcInfo.label}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <p className="font-bold text-charcoal-700">{o.customerName}</p>
                      <p className="text-[11px] text-cocoa-500">{o.phone}</p>
                      {o.createdByAdminName && (
                        <span className="text-[10px] text-cocoa-400 block">By {o.createdByAdminName}</span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-semibold text-charcoal-700">{o.items?.length || 0} item(s)</span>
                      <p className="text-[11px] text-cocoa-500 truncate max-w-[210px]">
                        {o.items?.map((i: any) => `${i.productTitle} ×${i.quantity}`).join(', ')}
                      </p>
                      <span className="text-[10px] text-cocoa-400 uppercase tracking-wider">
                        {(o.fulfillmentType || 'COURIER_SHIPPING').replace(/_/g, ' ')}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-bold text-charcoal-700 block">{formatPrice(o.totalAmount)}</span>
                      <span
                        className={`inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          PAYMENT_STYLE[o.paymentStatus || 'UNPAID'] || 'bg-stone-100 text-cocoa-700'
                        }`}
                      >
                        {o.paymentStatus || 'UNPAID'} • {o.paymentMethod}
                      </span>
                      {balance > 0 && o.status !== 'CANCELLED' && (
                        <span className="block text-[10px] text-rose-600 font-semibold mt-0.5">
                          Due: {formatPrice(balance)}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <select
                        value={o.status}
                        disabled={updatingId === o.orderNumber}
                        onChange={(e) => handleStatusChange(o.orderNumber, e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-cocoa-500/20 bg-white text-[11px] font-bold text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                      >
                        {!STATUS_OPTIONS.includes(o.status) && (
                          <option value={o.status}>{o.status.replace(/_/g, ' ')}</option>
                        )}
                        {STATUS_OPTIONS.filter((s) => s !== 'ALL').map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <Link
                        href={`/admin/orders/${o.orderNumber}`}
                        className="inline-block py-1.5 px-3 rounded-xl bg-vanilla-100 hover:bg-vanilla-200 text-[11px] font-bold text-charcoal-700"
                      >
                        Manage
                      </Link>
                      <Link
                        href={`/admin/orders/${o.orderNumber}/invoice`}
                        target="_blank"
                        className="inline-flex items-center gap-1 py-1.5 px-2.5 rounded-xl border border-cocoa-500/20 text-[11px] font-semibold text-charcoal-700 hover:bg-vanilla-100"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Invoice</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-cocoa-400 text-xs">
                    No matching orders found for the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
