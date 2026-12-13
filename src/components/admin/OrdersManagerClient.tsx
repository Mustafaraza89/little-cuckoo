'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShoppingBag, Truck, ExternalLink, Check, AlertCircle, MessageCircle } from 'lucide-react';
import { formatPrice, formatDate } from '@/lib/utils';

export default function OrdersManagerClient({ initialOrders }: { initialOrders: any[] }) {
  const [orders, setOrders] = useState(initialOrders);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterSource, setFilterSource] = useState('ALL');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = orders.filter((o) => {
    const matchStatus = filterStatus === 'ALL' || o.status === filterStatus;
    const matchSource = filterSource === 'ALL' || (o.orderSource || 'WEBSITE') === filterSource;
    return matchStatus && matchSource;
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
        setOrders((prev) => prev.map((o) => (o.orderNumber === orderNumber ? { ...o, status: newStatus } : o)));
        setSuccessMsg(`Order ${orderNumber} updated to ${newStatus}`);
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        setErrorMsg(data.error || `Could not update ${orderNumber}`);
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Status update failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleTrackingUpdate = async (orderNumber: string, trackingNumber: string) => {
    try {
      await fetch(`/api/orders/${orderNumber}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackingNumber, courierName: 'Delhivery' }),
      });
      setOrders((prev) => prev.map((o) => (o.orderNumber === orderNumber ? { ...o, trackingNumber } : o)));
      setSuccessMsg(`Tracking updated for ${orderNumber}`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      {/* Order Source & Status Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-xs">
          {['ALL', 'WEBSITE', 'WHATSAPP', 'MANUAL'].map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setFilterSource(src)}
              className={`px-3 py-1.5 rounded-full font-bold border transition-colors cursor-pointer ${
                filterSource === src
                  ? 'bg-charcoal-700 text-white border-charcoal-700'
                  : 'bg-white text-cocoa-700 border-cocoa-500/20 hover:border-charcoal-400'
              }`}
            >
              Source: {src}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {['ALL', 'REQUEST_CREATED', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 rounded-full font-bold border transition-colors cursor-pointer ${
                filterStatus === s
                  ? 'bg-strawberry-400 text-white border-strawberry-400 shadow-xs'
                  : 'bg-white text-cocoa-700 border-cocoa-500/20 hover:border-strawberry-300'
              }`}
            >
              {s.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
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
                <th className="py-3 px-4">Order Ref</th>
                <th className="py-3 px-4">Customer & Phone</th>
                <th className="py-3 px-4">Items / Details</th>
                <th className="py-3 px-4">Total Amount</th>
                <th className="py-3 px-4">Courier Tracking</th>
                <th className="py-3 px-4">Status Transition</th>
                <th className="py-3 px-4 text-right">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cocoa-500/10">
              {filtered.map((o) => (
                <tr key={o.id} className="hover:bg-vanilla-50 transition-colors">
                  <td className="py-3 px-4">
                    <span className="font-mono font-bold text-strawberry-600 block">{o.orderNumber}</span>
                    <span className="text-[11px] text-cocoa-500 block">{formatDate(o.createdAt)}</span>
                    <span
                      className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        o.orderSource === 'WHATSAPP'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-vanilla-200 text-charcoal-700'
                      }`}
                    >
                      {o.orderSource === 'WHATSAPP' && <MessageCircle className="w-3 h-3" />}
                      {o.orderSource || 'WEBSITE'}
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <p className="font-bold text-charcoal-700">{o.customerName}</p>
                    <p className="text-[11px] text-cocoa-500">{o.phone}</p>
                  </td>

                  <td className="py-3 px-4">
                    <span className="font-semibold text-charcoal-700">{o.items?.length || 0} items</span>
                    <p className="text-[11px] text-cocoa-500 truncate max-w-xs">
                      {o.items?.map((i: any) => `${i.productTitle} (${i.variantTitle})`).join(', ')}
                    </p>
                  </td>

                  <td className="py-3 px-4">
                    <span className="font-bold text-charcoal-700">{formatPrice(o.totalAmount)}</span>
                    <span className="block text-[10px] text-emerald-700 font-semibold">{o.paymentMethod}</span>
                  </td>

                  <td className="py-3 px-4">
                    <input
                      type="text"
                      defaultValue={o.trackingNumber || ''}
                      placeholder="Enter AWB #"
                      onBlur={(e) => handleTrackingUpdate(o.orderNumber, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-cocoa-500/20 text-xs font-mono w-32 focus:outline-none focus:border-strawberry-400"
                    />
                  </td>

                  <td className="py-3 px-4">
                    <select
                      value={o.status}
                      disabled={updatingId === o.orderNumber}
                      onChange={(e) => handleStatusChange(o.orderNumber, e.target.value)}
                      className="px-2.5 py-1 rounded-xl border border-cocoa-500/20 bg-white text-xs font-bold text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                    >
                      <option value="REQUEST_CREATED">REQUEST CREATED</option>
                      <option value="AWAITING_CONFIRMATION">AWAITING CONFIRMATION</option>
                      <option value="AWAITING_PAYMENT">AWAITING PAYMENT</option>
                      <option value="CONFIRMED">CONFIRMED</option>
                      <option value="PROCESSING">PROCESSING</option>
                      <option value="SHIPPED">SHIPPED</option>
                      <option value="DELIVERED">DELIVERED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                  </td>

                  <td className="py-3 px-4 text-right">
                    <Link
                      href={`/order-success/${o.orderNumber}`}
                      target="_blank"
                      className="py-1 px-2.5 rounded-lg border border-cocoa-500/20 text-[11px] font-semibold text-charcoal-700 hover:bg-vanilla-200"
                    >
                      Invoice ↗
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
