'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Printer,
  MessageCircle,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Clock,
  Truck,
  Link2,
  Edit3,
  Save,
} from 'lucide-react';
import { formatPrice, formatDate } from '@/lib/utils';

const STATUS_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  PENDING_CONFIRMATION: ['CONFIRMED', 'PROCESSING', 'CANCELLED'],
  REQUEST_CREATED: ['PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  AWAITING_CONFIRMATION: ['PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  AWAITING_PAYMENT: ['PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
  PROCESSING: ['PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'RETURN_REQUESTED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'RETURN_REQUESTED', 'CANCELLED'],
  DELIVERED: ['RETURN_REQUESTED', 'RETURNED'],
  RETURN_REQUESTED: ['RETURNED', 'DELIVERED'],
  RETURNED: [],
  CANCELLED: [],
};

export default function OrderDetailAdminClient({
  initialOrder,
  razorpayEnabled,
  businessName,
}: {
  initialOrder: any;
  razorpayEnabled: boolean;
  businessName: string;
}) {
  const [order, setOrder] = useState(initialOrder);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Workflow update state
  const [nextStatus, setNextStatus] = useState(order.status);
  const [restoreStock, setRestoreStock] = useState(true);
  const [courierName, setCourierName] = useState(order.courierName || '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [statusNotes, setStatusNotes] = useState('');

  // Record Manual Payment state
  const balance = Math.max(0, Math.round(((order.totalAmount || 0) - (order.amountPaid || 0)) * 100) / 100);
  const [payAmount, setPayAmount] = useState(String(balance));
  const [payMethod, setPayMethod] = useState<'CASH' | 'COD' | 'MANUAL_UPI' | 'BANK_TRANSFER' | 'SHOP_CARD'>('CASH');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Edit Order Customer/Shipping state
  const parsedAddr = (() => {
    try {
      return JSON.parse(order.shippingAddress || '{}');
    } catch {
      return {};
    }
  })();
  const [editingInfo, setEditingInfo] = useState(false);
  const [editCustomerName, setEditCustomerName] = useState(order.customerName || '');
  const [editPhone, setEditPhone] = useState(order.phone || '');
  const [editDiscount, setEditDiscount] = useState(String(order.discount || 0));
  const [editShipping, setEditShipping] = useState(String(order.shippingFee || 0));
  const [editStreet, setEditStreet] = useState(parsedAddr.street || '');
  const [editCity, setEditCity] = useState(parsedAddr.city || '');
  const [editState, setEditState] = useState(parsedAddr.state || '');
  const [editPostalCode, setEditPostalCode] = useState(parsedAddr.postalCode || '');
  const [editAdminNotes, setEditAdminNotes] = useState(order.adminNotes || '');

  // Razorpay Payment Link state
  const [generatedLink, setGeneratedLink] = useState('');

  const allowedNext = [order.status, ...(STATUS_TRANSITIONS[order.status] || [])];

  const handleStatusUpdate = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${order.orderNumber}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          restoreStockOnCancelOrReturn: restoreStock,
          courierName,
          trackingNumber,
          notes: statusNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Update failed');
      setOrder(data.order);
      setNextStatus(data.order.status);
      setStatusNotes('');
      setFeedback({ type: 'success', text: `Order updated to ${data.order.status.replace(/_/g, ' ')}.` });
    } catch (e: any) {
      setFeedback({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${order.orderNumber}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RECORD_PAYMENT',
          payment: {
            amount: Number(payAmount),
            paymentMethod: payMethod,
            transactionRef: payRef,
            notes: payNotes,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Payment failed');
      setOrder(data.order);
      const newBal = Math.max(0, Math.round((data.order.totalAmount - data.order.amountPaid) * 100) / 100);
      setPayAmount(String(newBal));
      setPayRef('');
      setPayNotes('');
      setFeedback({ type: 'success', text: `Payment recorded. Status: ${data.order.paymentStatus}.` });
    } catch (e: any) {
      setFeedback({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOrderEdits = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${order.orderNumber}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'EDIT_ORDER',
          customerName: editCustomerName,
          phone: editPhone,
          discount: Number(editDiscount || 0),
          shippingFee: Number(editShipping || 0),
          courierName,
          trackingNumber,
          adminNotes: editAdminNotes,
          shippingAddress: {
            ...parsedAddr,
            fullName: editCustomerName,
            phone: editPhone,
            street: editStreet,
            city: editCity,
            state: editState,
            postalCode: editPostalCode,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Edit failed');
      setOrder(data.order);
      setEditingInfo(false);
      setFeedback({ type: 'success', text: 'Order details updated with audit trail.' });
    } catch (e: any) {
      setFeedback({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const handleGeneratePaymentLink = async () => {
    if (!razorpayEnabled) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.orderNumber}/payment-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: balance }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not generate link');
      setGeneratedLink(data.shortUrl);
      setFeedback({ type: 'success', text: 'Razorpay Payment Link created.' });
    } catch (e: any) {
      setFeedback({ type: 'error', text: e.message });
    } finally {
      setBusy(false);
    }
  };

  const cleanCustomerPhone = String(order.phone || '').replace(/[^\d]/g, '');
  const waCustomerTarget = cleanCustomerPhone.length === 10 ? `91${cleanCustomerPhone}` : cleanCustomerPhone;
  const openCustomerWhatsApp = (msg: string) => {
    if (!waCustomerTarget || waCustomerTarget.length < 10) {
      setFeedback({ type: 'error', text: 'Valid 10-digit customer mobile number needed for WhatsApp outreach.' });
      return;
    }
    window.open(`https://wa.me/${waCustomerTarget}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const itemSummaryText = (order.items || [])
    .map((i: any) => `- ${i.productTitle} (${i.variantTitle}) x${i.quantity} = ${formatPrice(i.totalPrice)}`)
    .join('\n');

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cocoa-500 hover:text-strawberry-600"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Orders &amp; Shipments</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5 mt-1">
            <h1 className="font-serif text-2xl text-charcoal-700 font-mono">{order.orderNumber}</h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-vanilla-200 text-charcoal-700">
              {order.orderSource}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-strawberry-100 text-strawberry-700">
              {order.status.replace(/_/g, ' ')}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700">
              {order.paymentStatus}
            </span>
          </div>
          <p className="text-xs text-cocoa-500 mt-0.5">
            Invoice: <strong>{order.invoiceNumber || '—'}</strong> • Placed {formatDate(order.createdAt)} • Stock Deducted:{' '}
            <strong>{order.stockDeducted ? 'YES' : 'NO'}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/orders/${order.orderNumber}/invoice`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-charcoal-700 hover:bg-charcoal-800 text-white text-xs font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Invoice / Print Receipt</span>
          </Link>
          <button
            type="button"
            onClick={() => setEditingInfo((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-cocoa-500/20 text-xs font-bold text-charcoal-700 hover:bg-vanilla-100 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{editingInfo ? 'Cancel Edit' : 'Edit Order'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-6">
          {/* Edit Form (if toggled) */}
          {editingInfo && (
            <div className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-strawberry-300 shadow-soft space-y-4 text-xs">
              <h2 className="font-serif text-lg text-charcoal-700">Edit Order Customer, Address &amp; Adjustments</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Customer Name</label>
                  <input value={editCustomerName} onChange={(e) => setEditCustomerName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Mobile Number</label>
                  <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1">Street Address</label>
                  <input value={editStreet} onChange={(e) => setEditStreet(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
                </div>
                <div>
                  <label className="block font-bold mb-1">City</label>
                  <input value={editCity} onChange={(e) => setEditCity(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
                </div>
                <div>
                  <label className="block font-bold mb-1">PIN Code</label>
                  <input value={editPostalCode} onChange={(e) => setEditPostalCode(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Order Discount (₹)</label>
                  <input type="number" min={0} value={editDiscount} onChange={(e) => setEditDiscount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Shipping Fee (₹)</label>
                  <input type="number" min={0} value={editShipping} onChange={(e) => setEditShipping(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1">Internal Admin Notes</label>
                  <input value={editAdminNotes} onChange={(e) => setEditAdminNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveOrderEdits}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-strawberry-400 text-white font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Audited Order Changes</span>
              </button>
            </div>
          )}

          {/* Line Items */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">Order Items &amp; Financial Breakdown</h2>
            <div className="divide-y divide-cocoa-500/10 text-xs">
              {(order.items || []).map((item: any) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-bold text-charcoal-700">{item.productTitle}</p>
                    <p className="text-[11px] text-cocoa-500">
                      {item.variantTitle} • SKU: {item.sku} • Qty: {item.quantity}
                    </p>
                    {item.priceOverridden && (
                      <span className="inline-block mt-0.5 text-[10px] px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                        Price Overridden (Cat: {formatPrice(item.originalUnitPrice)} → {formatPrice(item.unitPrice)})
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-charcoal-700">{formatPrice(item.totalPrice)}</p>
                    <p className="text-[11px] text-cocoa-400">{formatPrice(item.unitPrice)} each</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-cocoa-500/10 space-y-1 text-xs text-cocoa-600">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(order.subtotal)}</span></div>
              {order.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatPrice(order.discount)}</span></div>}
              <div className="flex justify-between"><span>Shipping ({order.fulfillmentType})</span><span>{formatPrice(order.shippingFee)}</span></div>
              <div className="flex justify-between text-[11px] text-cocoa-400"><span>Included GST</span><span>{formatPrice(order.taxAmount)}</span></div>
              <div className="flex justify-between text-sm font-bold text-charcoal-700 pt-2 border-t border-cocoa-500/10">
                <span>Grand Total</span><span>{formatPrice(order.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Total Paid</span><span>{formatPrice(order.amountPaid)}</span>
              </div>
              {order.amountRefunded > 0 && (
                <div className="flex justify-between text-stone-600">
                  <span>Refunded</span><span>{formatPrice(order.amountRefunded)}</span>
                </div>
              )}
              <div className="flex justify-between text-rose-600 font-bold">
                <span>Outstanding Balance</span><span>{formatPrice(balance)}</span>
              </div>
            </div>
          </div>

          {/* Payment Ledger */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-strawberry-500" />
              <span>Payment Ledger ({order.payments?.length || 0})</span>
            </h2>
            {order.payments && order.payments.length > 0 ? (
              <div className="space-y-2 text-xs">
                {order.payments.map((p: any) => (
                  <div key={p.id} className="p-3 rounded-2xl bg-vanilla-50 border border-cocoa-500/10 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-charcoal-700">
                        {formatPrice(p.amount)} • {p.paymentMethod} ({p.provider})
                      </p>
                      <p className="text-[11px] text-cocoa-500">
                        {p.isGatewayVerified ? 'Gateway Signature Verified' : 'Admin Recorded Manual Entry'} •{' '}
                        {p.transactionRef || 'No Ref'} {p.receivedBy ? `• By ${p.receivedBy}` : ''}
                      </p>
                    </div>
                    <span className="text-[11px] text-cocoa-400">{formatDate(p.paidAt || p.createdAt)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-cocoa-400">No payments recorded yet.</p>
            )}

            {/* Add Payment Entry */}
            {balance > 0 && order.status !== 'CANCELLED' && (
              <form onSubmit={handleRecordPayment} className="p-4 rounded-2xl bg-vanilla-100/70 border border-cocoa-500/10 space-y-3 text-xs">
                <p className="font-bold text-charcoal-700">Record Partial or Balance Payment</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    min={1}
                    max={balance}
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="Amount (₹)"
                    className="px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white font-bold"
                  />
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as any)}
                    className="px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white"
                  >
                    <option value="CASH">Cash</option>
                    <option value="MANUAL_UPI">UPI — Manual</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="SHOP_CARD">Shop Card POS</option>
                    <option value="COD">Cash on Delivery</option>
                  </select>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="UTR / UPI Ref"
                    className="px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white"
                  />
                </div>
                <div className="flex flex-wrap gap-2 items-center">
                  <input
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Payment note (optional)"
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    Record Payment
                  </button>
                </div>
              </form>
            )}

            {/* Razorpay Payment Link Control */}
            <div className="p-3.5 rounded-2xl border border-cocoa-500/15 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-charcoal-700 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-strawberry-500" />
                  <span>Razorpay Payment Link</span>
                </p>
                <p className="text-[11px] text-cocoa-500">
                  {razorpayEnabled
                    ? `Generate online payment link for balance ${formatPrice(balance)}.`
                    : 'Disabled — awaiting owner Razorpay credentials & activation.'}
                </p>
              </div>
              <button
                type="button"
                disabled={!razorpayEnabled || balance <= 0 || busy}
                onClick={handleGeneratePaymentLink}
                className="px-3.5 py-2 rounded-xl bg-charcoal-700 text-white font-bold disabled:opacity-40 cursor-pointer"
              >
                {razorpayEnabled ? 'Generate Link' : 'Pending Razorpay Setup'}
              </button>
            </div>
            {generatedLink && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-mono break-all">
                Payment Link: {generatedLink}
              </div>
            )}
          </div>

          {/* Status History Timeline */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-3">
            <h2 className="font-serif text-lg text-charcoal-700 flex items-center gap-2">
              <Clock className="w-4 h-4 text-strawberry-500" />
              <span>Audit &amp; Status Timeline</span>
            </h2>
            <div className="space-y-2 text-xs">
              {(order.statusHistory || []).map((h: any) => (
                <div key={h.id} className="flex items-start justify-between gap-3 py-2 border-b border-cocoa-500/10 last:border-0">
                  <div>
                    <p className="font-bold text-charcoal-700">
                      {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                    </p>
                    <p className="text-[11px] text-cocoa-500">
                      {h.changedByName || 'System'} {h.notes ? `• ${h.notes}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] text-cocoa-400 shrink-0">{formatDate(h.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-4 space-y-6">
          {/* Status & Courier Transition */}
          <div className="bg-white p-5 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-3 text-xs">
            <h2 className="font-serif text-lg text-charcoal-700 flex items-center gap-2">
              <Truck className="w-4 h-4 text-strawberry-500" />
              <span>Fulfillment &amp; Status</span>
            </h2>
            <div>
              <label className="block font-bold mb-1">Next Order Status</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white font-bold"
              >
                {allowedNext.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            {(nextStatus === 'CANCELLED' || nextStatus === 'RETURNED') && order.stockDeducted && (
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restoreStock}
                  onChange={(e) => setRestoreStock(e.target.checked)}
                />
                <span className="font-semibold text-amber-900">Restore eligible items to live stock</span>
              </label>
            )}
            <div>
              <label className="block font-bold mb-1">Courier Partner</label>
              <input value={courierName} onChange={(e) => setCourierName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
            </div>
            <div>
              <label className="block font-bold mb-1">AWB / Tracking #</label>
              <input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20 font-mono" />
            </div>
            <div>
              <label className="block font-bold mb-1">Transition Note</label>
              <input value={statusNotes} onChange={(e) => setStatusNotes(e.target.value)} placeholder="Optional status log note..." className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20" />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleStatusUpdate}
              className="w-full py-2.5 rounded-xl bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold cursor-pointer"
            >
              Update Status &amp; Tracking
            </button>
          </div>

          {/* Outbound Customer WhatsApp Communication */}
          <div className="bg-white p-5 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-2.5 text-xs">
            <h2 className="font-serif text-lg text-charcoal-700 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>Customer WhatsApp Outreach</span>
            </h2>
            <p className="text-[11px] text-cocoa-500">
              Opens click-to-chat directly to customer <strong>{order.phone}</strong>. Never sends automated unapproved messages.
            </p>
            <button
              type="button"
              onClick={() =>
                openCustomerWhatsApp(
                  `Hello ${order.customerName}! Thank you for shopping with ${businessName}.\nYour order ${order.orderNumber} (${formatPrice(order.totalAmount)}) is ${order.status.replace(/_/g, ' ')}.`
                )
              }
              className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-left cursor-pointer"
            >
              • Share Order Confirmation
            </button>
            <button
              type="button"
              onClick={() =>
                openCustomerWhatsApp(
                  `Hello ${order.customerName}, friendly reminder from ${businessName} regarding order ${order.orderNumber}. Outstanding balance: ${formatPrice(balance)}.${generatedLink ? `\nPay via: ${generatedLink}` : ''}`
                )
              }
              className="w-full py-2 px-3 rounded-xl bg-vanilla-100 hover:bg-vanilla-200 text-charcoal-700 font-bold text-left cursor-pointer"
            >
              • Share Payment Reminder
            </button>
            <button
              type="button"
              onClick={() =>
                openCustomerWhatsApp(
                  `Hello ${order.customerName}! Your ${businessName} order ${order.orderNumber} has shipping details:\nCourier: ${order.courierName || 'Standard'}\nTracking #: ${order.trackingNumber || 'Preparing dispatch'}`
                )
              }
              className="w-full py-2 px-3 rounded-xl bg-vanilla-100 hover:bg-vanilla-200 text-charcoal-700 font-bold text-left cursor-pointer"
            >
              • Share Shipping Details
            </button>
            <button
              type="button"
              onClick={() =>
                openCustomerWhatsApp(
                  `${businessName} Order Summary — ${order.orderNumber}\nInvoice: ${order.invoiceNumber || order.orderNumber}\n${itemSummaryText}\nTotal: ${formatPrice(order.totalAmount)} | Paid: ${formatPrice(order.amountPaid)} | Due: ${formatPrice(balance)}`
                )
              }
              className="w-full py-2 px-3 rounded-xl bg-vanilla-100 hover:bg-vanilla-200 text-charcoal-700 font-bold text-left cursor-pointer"
            >
              • Share Full Order Summary
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
