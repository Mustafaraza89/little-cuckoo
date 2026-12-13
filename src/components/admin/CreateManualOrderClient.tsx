'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Search,
  UserPlus,
  Plus,
  Trash2,
  CreditCard,
  Truck,
  Store,
  Phone,
  MessageCircle,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  Printer,
  FileCheck2,
  Sparkles,
} from 'lucide-react';
import { formatPrice } from '@/lib/utils';
import SafeImage from '@/components/ui/SafeImage';

const INDIAN_STATES = [
  'Gujarat', 'Maharashtra', 'Delhi', 'Karnataka', 'Tamil Nadu', 'Rajasthan', 'Uttar Pradesh',
  'Madhya Pradesh', 'West Bengal', 'Telangana', 'Kerala', 'Punjab', 'Haryana', 'Bihar',
  'Odisha', 'Assam', 'Jharkhand', 'Chhattisgarh', 'Uttarakhand', 'Goa', 'Chandigarh',
];

interface SelectedLine {
  variantId: string;
  productId: string;
  title: string;
  size: string;
  colorName: string;
  sku: string;
  stock: number;
  catalogPrice: number;
  unitPrice: number;
  itemDiscountAmount: number;
  overrideReason: string;
  quantity: number;
  imageUrl?: string;
}

export default function CreateManualOrderClient({
  defaultShippingFee,
  freeShippingThreshold,
  defaultGstPercent,
  defaultCourier,
  razorpayEnabled,
  brandCity,
  brandState,
  brandPincode,
}: {
  defaultShippingFee: number;
  freeShippingThreshold: number;
  defaultGstPercent: number;
  defaultCourier: string;
  razorpayEnabled: boolean;
  brandCity: string;
  brandState: string;
  brandPincode: string;
}) {
  const router = useRouter();

  // Channel & Fulfillment
  const [orderSource, setOrderSource] = useState<'PHONE_CALL' | 'WHATSAPP' | 'WALK_IN' | 'MANUAL_ADMIN'>('PHONE_CALL');
  const [fulfillmentType, setFulfillmentType] = useState<
    'HOME_DELIVERY' | 'STORE_PICKUP' | 'LOCAL_DELIVERY' | 'COURIER_SHIPPING' | 'WALK_IN_IMMEDIATE'
  >('COURIER_SHIPPING');

  // Customer search / offline creation
  const [custSearch, setCustSearch] = useState('');
  const [custResults, setCustResults] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);
  const [customerForm, setCustomerForm] = useState({
    name: '',
    phone: '',
    alternatePhone: '',
    email: '',
    notes: '',
  });

  // Delivery address
  const [shippingAddress, setShippingAddress] = useState({
    street: '',
    apartment: '',
    city: brandCity || 'Rajkot',
    state: brandState || 'Gujarat',
    postalCode: brandPincode || '360002',
    country: 'India',
  });
  const [sameAsBilling, setSameAsBilling] = useState(true);
  const [courierName, setCourierName] = useState(defaultCourier || 'Delhivery');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [estimatedDelivery, setEstimatedDelivery] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  // Product lookup & order items
  const [prodSearch, setProdSearch] = useState('');
  const [prodResults, setProdResults] = useState<any[]>([]);
  const [lines, setLines] = useState<SelectedLine[]>([]);

  // Discounts, Shipping & Payment
  const [orderDiscountType, setOrderDiscountType] = useState<'NONE' | 'PERCENTAGE' | 'FIXED'>('NONE');
  const [orderDiscountValue, setOrderDiscountValue] = useState<string>('0');
  const [shippingWaived, setShippingWaived] = useState(false);
  const [shippingOverride, setShippingOverride] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<
    'CASH' | 'COD' | 'MANUAL_UPI' | 'BANK_TRANSFER' | 'SHOP_CARD' | 'RAZORPAY' | 'RAZORPAY_LINK'
  >('CASH');
  const [amountReceived, setAmountReceived] = useState<string>('0');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [receivedBy, setReceivedBy] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Auto-adjust default fulfillment when switching Walk-in vs Delivery
  useEffect(() => {
    if (orderSource === 'WALK_IN') {
      setFulfillmentType('WALK_IN_IMMEDIATE');
      setShippingWaived(true);
    } else if (fulfillmentType === 'WALK_IN_IMMEDIATE') {
      setFulfillmentType('COURIER_SHIPPING');
      setShippingWaived(false);
    }
  }, [orderSource]);

  const fetchLookup = useCallback(async (type: 'customer' | 'product', q: string) => {
    try {
      const res = await fetch(`/api/admin/orders/lookup?type=${type}&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (data.success) {
        if (type === 'customer') setCustResults(data.customers || []);
        if (type === 'product') setProdResults(data.products || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchLookup('product', prodSearch);
  }, [prodSearch, fetchLookup]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (custSearch.trim().length >= 2) fetchLookup('customer', custSearch);
    }, 250);
    return () => clearTimeout(t);
  }, [custSearch, fetchLookup]);

  const selectExistingCustomer = (c: any) => {
    setSelectedCustomer(c);
    setCustomerForm({
      name: c.name || '',
      phone: c.phone || '',
      alternatePhone: c.alternatePhone || '',
      email: c.email || '',
      notes: c.notes || '',
    });
    const addr = c.addresses?.[0];
    if (addr) {
      setShippingAddress({
        street: addr.street || '',
        apartment: addr.apartment || '',
        city: addr.city || brandCity || 'Rajkot',
        state: addr.state || brandState || 'Gujarat',
        postalCode: addr.postalCode || brandPincode || '360002',
        country: addr.country || 'India',
      });
    }
    setCustResults([]);
    setCustSearch('');
  };

  const addVariantLine = (prod: any, variant: any) => {
    const existingIdx = lines.findIndex((l) => l.variantId === variant.id);
    if (existingIdx >= 0) {
      setLines((prev) =>
        prev.map((l, idx) =>
          idx === existingIdx ? { ...l, quantity: l.quantity + 1 } : l
        )
      );
      return;
    }

    const catalogPrice = Number(prod.salePrice || prod.regularPrice || 0);
    setLines((prev) => [
      ...prev,
      {
        variantId: variant.id,
        productId: prod.id,
        title: prod.title,
        size: variant.size,
        colorName: variant.colorName,
        sku: variant.sku,
        stock: variant.stock,
        catalogPrice,
        unitPrice: catalogPrice,
        itemDiscountAmount: 0,
        overrideReason: '',
        quantity: 1,
        imageUrl: prod.images?.[0]?.url,
      },
    ]);
  };

  // Client preview summary matching server logic
  const round2 = (n: number) => Math.round((n || 0) * 100) / 100;
  const subtotal = round2(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  const itemDiscounts = round2(lines.reduce((s, l) => s + Math.min(l.unitPrice * l.quantity, l.itemDiscountAmount || 0), 0));
  const afterItemDiscount = round2(Math.max(0, subtotal - itemDiscounts));

  let orderDiscount = 0;
  const discVal = Math.max(0, Number(orderDiscountValue || 0));
  if (orderDiscountType === 'PERCENTAGE') {
    orderDiscount = round2(afterItemDiscount * (Math.min(100, discVal) / 100));
  } else if (orderDiscountType === 'FIXED') {
    orderDiscount = round2(Math.min(afterItemDiscount, discVal));
  }

  const totalDiscount = round2(itemDiscounts + orderDiscount);
  const taxableAmount = round2(Math.max(0, subtotal - totalDiscount));
  const isWalkInMode = orderSource === 'WALK_IN' || fulfillmentType === 'WALK_IN_IMMEDIATE' || fulfillmentType === 'STORE_PICKUP';
  const autoShipping =
    isWalkInMode || shippingWaived || taxableAmount >= freeShippingThreshold
      ? 0
      : defaultShippingFee;
  const finalShipping =
    !shippingWaived && shippingOverride.trim() !== ''
      ? Math.max(0, round2(Number(shippingOverride)))
      : autoShipping;
  const taxAmount = round2(taxableAmount * ((defaultGstPercent || 5) / 100));
  const grandTotal = round2(taxableAmount + finalShipping);
  const paidNum = Math.max(0, round2(Number(amountReceived || 0)));
  const balanceDue = round2(Math.max(0, grandTotal - paidNum));

  const submitOrder = async (
    actionMode: 'DRAFT' | 'CREATE' | 'CONFIRM' | 'FULFILL',
    openInvoiceAfter = false
  ) => {
    if (submitting) return;
    setErrorMsg('');

    if (!customerForm.name.trim() || !customerForm.phone.trim()) {
      setErrorMsg('Customer Full Name and Mobile Number are required.');
      return;
    }
    if (lines.length === 0) {
      setErrorMsg('Please add at least one product variant to the order.');
      return;
    }
    if (!isWalkInMode && (!shippingAddress.street.trim() || !shippingAddress.city.trim())) {
      setErrorMsg('Delivery street address and city are required for shipped/home delivery orders.');
      return;
    }
    if (paidNum > grandTotal + 0.01) {
      setErrorMsg('Amount received cannot exceed the Grand Total.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderSource,
          fulfillmentType,
          actionMode,
          customerId: selectedCustomer?.id || null,
          customer: customerForm,
          shippingAddress: {
            fullName: customerForm.name.trim(),
            phone: customerForm.phone.trim(),
            ...shippingAddress,
          },
          billingAddress: sameAsBilling ? null : shippingAddress,
          items: lines.map((l) => ({
            variantId: l.variantId,
            quantity: l.quantity,
            overrideUnitPrice: l.unitPrice,
            itemDiscountAmount: l.itemDiscountAmount,
            overrideReason: l.overrideReason || undefined,
          })),
          orderDiscountType,
          orderDiscountValue: Number(orderDiscountValue || 0),
          shippingWaived,
          shippingOverride: shippingOverride.trim() !== '' ? Number(shippingOverride) : null,
          courierName,
          trackingNumber,
          estimatedDelivery: estimatedDelivery || null,
          deliveryNotes,
          adminNotes,
          payment: {
            method: paymentMethod,
            amountReceived: paidNum,
            transactionRef,
            notes: paymentNotes,
            receivedBy,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not create order');
      }

      if (openInvoiceAfter) {
        router.push(`/admin/orders/${data.orderNumber}/invoice`);
      } else {
        router.push(`/admin/orders/${data.orderNumber}?created=1`);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Order creation failed');
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cocoa-500 hover:text-strawberry-600"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Orders &amp; Shipments</span>
          </Link>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal-700">Create Manual Order</h1>
          <p className="text-xs text-cocoa-500">
            Phone call, WhatsApp, or walk-in boutique sales synchronized with live variant stock and tax invoices.
          </p>
        </div>

        {/* Channel Selector */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'PHONE_CALL', label: 'Phone Call', icon: Phone },
            { id: 'WHATSAPP', label: 'WhatsApp', icon: MessageCircle },
            { id: 'WALK_IN', label: 'Walk-in Shop', icon: Store },
            { id: 'MANUAL_ADMIN', label: 'Manual Admin', icon: ClipboardList },
          ].map((ch) => {
            const Icon = ch.icon;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setOrderSource(ch.id as any)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                  orderSource === ch.id
                    ? 'bg-strawberry-400 text-white border-strawberry-400 shadow-soft'
                    : 'bg-white text-charcoal-700 border-cocoa-500/20 hover:border-strawberry-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Customer Selection */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg text-charcoal-700 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-strawberry-500" />
                <span>1. Customer Details (Existing or Offline Walk-in)</span>
              </h2>
              {selectedCustomer && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomer(null);
                    setCustomerForm({ name: '', phone: '', alternatePhone: '', email: '', notes: '' });
                  }}
                  className="text-[11px] font-bold text-strawberry-600 hover:underline cursor-pointer"
                >
                  Clear Linked Customer
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-cocoa-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={custSearch}
                onChange={(e) => setCustSearch(e.target.value)}
                placeholder="Search existing customer by name, mobile, email, or customer ID..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-cocoa-500/20 text-xs focus:outline-none focus:border-strawberry-400"
              />
              {custResults.length > 0 && (
                <div className="absolute z-20 mt-1 w-full bg-white rounded-2xl border border-cocoa-500/20 shadow-xl max-h-60 overflow-y-auto divide-y divide-cocoa-500/10">
                  {custResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectExistingCustomer(c)}
                      className="w-full text-left px-4 py-2.5 hover:bg-vanilla-100 text-xs flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <p className="font-bold text-charcoal-700">{c.name}</p>
                        <p className="text-[11px] text-cocoa-500">
                          {c.phone || 'No mobile'} {c.email ? `• ${c.email}` : '• Offline customer'}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-vanilla-200 text-cocoa-700">
                        {c.orders?.length || 0} orders
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedCustomer && (
              <div className="p-3 rounded-2xl bg-sky-50/70 border border-sky-200 text-[11px] text-sky-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Linked Customer: <strong>{selectedCustomer.name}</strong> ({selectedCustomer.customerType}) •{' '}
                  {selectedCustomer.orders?.length || 0} past orders
                </span>
                {selectedCustomer.addresses?.length > 0 && (
                  <span className="text-sky-700">Default address loaded below</span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={customerForm.name}
                  onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
                  placeholder="Customer full name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  value={customerForm.phone}
                  onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                  placeholder="10-digit WhatsApp / Call mobile"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Alternate Mobile (Optional)</label>
                <input
                  type="tel"
                  value={customerForm.alternatePhone}
                  onChange={(e) => setCustomerForm({ ...customerForm, alternatePhone: e.target.value })}
                  placeholder="Optional secondary number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Email (Optional — never forced)</label>
                <input
                  type="email"
                  value={customerForm.email}
                  onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })}
                  placeholder="Leave blank if offline customer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-charcoal-700 mb-1">Customer Notes (Optional)</label>
                <input
                  type="text"
                  value={customerForm.notes}
                  onChange={(e) => setCustomerForm({ ...customerForm, notes: e.target.value })}
                  placeholder="VIP gift preference, baby age/sizing notes..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
            </div>
          </div>

          {/* 2. Searchable Multi-Product & Variant Selector */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">2. Select Products &amp; Variants</h2>

            <div className="relative">
              <Search className="w-4 h-4 text-cocoa-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Search products by title, SKU, or category..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-cocoa-500/20 text-xs focus:outline-none focus:border-strawberry-400"
              />
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {prodResults.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-2xl border border-cocoa-500/10 bg-vanilla-50/60 space-y-2"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-vanilla-200 shrink-0">
                      <SafeImage src={p.images?.[0]?.url || '/placeholder.png'} alt={p.title} fill className="object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-charcoal-700 truncate">{p.title}</p>
                      <p className="text-[11px] text-cocoa-500">
                        SKU: {p.sku} • {p.category?.name} •{' '}
                        <strong className="text-charcoal-700">
                          {formatPrice(p.salePrice || p.regularPrice)}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {p.variants?.map((v: any) => (
                      <button
                        key={v.id}
                        type="button"
                        disabled={v.stock <= 0}
                        onClick={() => addVariantLine(p, v)}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold border flex items-center gap-1 transition-colors cursor-pointer ${
                          v.stock > 0
                            ? 'bg-white border-cocoa-500/20 hover:border-strawberry-400 text-charcoal-700'
                            : 'bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed'
                        }`}
                      >
                        <Plus className="w-3 h-3 text-strawberry-500" />
                        <span>
                          {v.size} / {v.colorName} ({v.stock} left)
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Selected Order Items Table */}
            {lines.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-cocoa-500/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cocoa-600">
                  Selected Items ({lines.length}) — Authorized Price &amp; Discount Controls
                </h3>
                {lines.map((line, idx) => {
                  const lineTotal = round2(Math.max(0, line.unitPrice * line.quantity - line.itemDiscountAmount));
                  const overridden = line.unitPrice !== line.catalogPrice;
                  return (
                    <div
                      key={line.variantId}
                      className="p-3.5 rounded-2xl border border-cocoa-500/15 bg-white space-y-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-charcoal-700">{line.title}</p>
                          <p className="text-[11px] text-cocoa-500">
                            {line.size} • {line.colorName} • SKU: {line.sku} • Live Stock: {line.stock}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end">
                        <div>
                          <label className="block text-[10px] font-bold text-cocoa-500 mb-1">Qty</label>
                          <input
                            type="number"
                            min={1}
                            max={Math.max(1, line.stock)}
                            value={line.quantity}
                            onChange={(e) => {
                              const q = Math.max(1, parseInt(e.target.value || '1', 10));
                              setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, quantity: q } : l)));
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-cocoa-500/20"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-cocoa-500 mb-1">
                            Unit Price (Cat: ₹{line.catalogPrice})
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            value={line.unitPrice}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value || 0));
                              setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, unitPrice: val } : l)));
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-cocoa-500/20 font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-cocoa-500 mb-1">Item Discount (₹)</label>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            value={line.itemDiscountAmount}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value || 0));
                              setLines((prev) =>
                                prev.map((l, i) => (i === idx ? { ...l, itemDiscountAmount: val } : l))
                              );
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-cocoa-500/20"
                          />
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] text-cocoa-400">Line Net</span>
                          <strong className="text-sm text-charcoal-700">{formatPrice(lineTotal)}</strong>
                        </div>
                      </div>

                      {overridden && (
                        <input
                          type="text"
                          value={line.overrideReason}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, overrideReason: e.target.value } : l))
                            )
                          }
                          placeholder="Reason for unit price override (saved in audit log)..."
                          className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50/40 text-[11px]"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 3. Delivery & Fulfillment */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700 flex items-center gap-2">
              <Truck className="w-4 h-4 text-strawberry-500" />
              <span>3. Delivery &amp; Fulfillment Options</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Fulfillment Method</label>
                <select
                  value={fulfillmentType}
                  onChange={(e) => setFulfillmentType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 bg-white"
                >
                  <option value="COURIER_SHIPPING">Courier Shipping</option>
                  <option value="HOME_DELIVERY">Home Delivery</option>
                  <option value="LOCAL_DELIVERY">Local Delivery</option>
                  <option value="STORE_PICKUP">Store Pickup</option>
                  <option value="WALK_IN_IMMEDIATE">Immediate Walk-in Handover</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Courier Partner</label>
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Tracking Number (Optional)</label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="AWB / Tracking ID"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
            </div>

            {!isWalkInMode ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-charcoal-700 mb-1">Shipping Street Address *</label>
                  <input
                    type="text"
                    value={shippingAddress.street}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, street: e.target.value })}
                    placeholder="House / Flat no., building, street"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-charcoal-700 mb-1">City *</label>
                  <input
                    type="text"
                    value={shippingAddress.city}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-charcoal-700 mb-1">State *</label>
                  <select
                    value={shippingAddress.state}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 bg-white"
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-charcoal-700 mb-1">PIN Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={shippingAddress.postalCode}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, postalCode: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                  />
                </div>
                <div>
                  <label className="block font-bold text-charcoal-700 mb-1">Est. Delivery Date</label>
                  <input
                    type="date"
                    value={estimatedDelivery}
                    onChange={(e) => setEstimatedDelivery(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                  />
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-cocoa-500 bg-vanilla-100 p-3 rounded-2xl">
                Walk-in / Store Pickup selected — shipping street address is optional and shipping charge defaults to ₹0.
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Delivery / Packing Instructions</label>
                <input
                  type="text"
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Gift wrap requested, call before delivery..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Internal Order Notes</label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Staff reference or call log summary..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-charcoal-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sameAsBilling}
                onChange={(e) => setSameAsBilling(e.target.checked)}
              />
              <span>Billing address same as delivery address</span>
            </label>
          </div>
        </div>

        {/* RIGHT COLUMN: Summary, Discounts, Payment & Actions */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-6">
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4 text-xs">
            <h2 className="font-serif text-lg text-charcoal-700">Order Summary &amp; Pricing</h2>

            {/* Order-level Discount & Shipping Adjustments */}
            <div className="space-y-3 p-3.5 rounded-2xl bg-vanilla-50 border border-cocoa-500/10">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-cocoa-600 mb-1">Order Discount</label>
                  <select
                    value={orderDiscountType}
                    onChange={(e) => setOrderDiscountType(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-cocoa-500/20 bg-white"
                  >
                    <option value="NONE">None</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-cocoa-600 mb-1">Value</label>
                  <input
                    type="number"
                    min={0}
                    disabled={orderDiscountType === 'NONE'}
                    value={orderDiscountValue}
                    onChange={(e) => setOrderDiscountValue(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-cocoa-500/20 disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-1.5 font-semibold text-charcoal-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shippingWaived}
                    onChange={(e) => setShippingWaived(e.target.checked)}
                  />
                  <span>Waive Shipping</span>
                </label>
                {!shippingWaived && (
                  <input
                    type="number"
                    min={0}
                    value={shippingOverride}
                    onChange={(e) => setShippingOverride(e.target.value)}
                    placeholder={`Auto: ₹${autoShipping}`}
                    className="w-28 px-2.5 py-1 rounded-lg border border-cocoa-500/20 text-right"
                  />
                )}
              </div>
            </div>

            {/* Live Totals */}
            <div className="space-y-1.5 text-cocoa-600">
              <div className="flex justify-between">
                <span>Items ({lines.reduce((s, l) => s + l.quantity, 0)})</span>
                <span className="font-semibold text-charcoal-700">{formatPrice(subtotal)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discounts</span>
                  <span>-{formatPrice(totalDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>{finalShipping === 0 ? 'FREE / ₹0' : formatPrice(finalShipping)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-cocoa-400">
                <span>GST ({defaultGstPercent}% Included)</span>
                <span>{formatPrice(taxAmount)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-charcoal-700 pt-2 border-t border-cocoa-500/10">
                <span>Grand Total</span>
                <span className="text-strawberry-500">{formatPrice(grandTotal)}</span>
              </div>
            </div>

            {/* Payment Recording */}
            <div className="space-y-3 pt-3 border-t border-cocoa-500/10">
              <h3 className="font-bold text-charcoal-700 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-strawberry-500" />
                <span>Manual / Advance Payment</span>
              </h3>
              <div>
                <label className="block text-[10px] font-bold text-cocoa-600 mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="COD">Cash on Delivery (COD)</option>
                  <option value="MANUAL_UPI">UPI — Manual</option>
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / IMPS)</option>
                  <option value="SHOP_CARD">Card Payment at Shop (POS)</option>
                  <option value="RAZORPAY" disabled={!razorpayEnabled}>
                    Razorpay Online {razorpayEnabled ? '(Active)' : '(Pending Credentials)'}
                  </option>
                  <option value="RAZORPAY_LINK" disabled={!razorpayEnabled}>
                    Razorpay Payment Link {razorpayEnabled ? '(Active)' : '(Pending Credentials)'}
                  </option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-cocoa-600 mb-1">Amount Received (₹)</label>
                  <input
                    type="number"
                    min={0}
                    max={grandTotal}
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-cocoa-600 mb-1">Balance Due</label>
                  <div className="px-3 py-2 rounded-xl bg-vanilla-100 font-bold text-charcoal-700">
                    {formatPrice(balanceDue)}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAmountReceived(String(grandTotal))}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-[10px] cursor-pointer"
                >
                  Full Paid (₹{grandTotal})
                </button>
                <button
                  type="button"
                  onClick={() => setAmountReceived('0')}
                  className="px-2.5 py-1 rounded-lg bg-stone-100 text-cocoa-600 font-bold text-[10px] cursor-pointer"
                >
                  Unpaid (₹0)
                </button>
              </div>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="UPI Ref / Bank UTR / POS Auth # (Optional)"
                className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20"
              />
              <input
                type="text"
                value={receivedBy}
                onChange={(e) => setReceivedBy(e.target.value)}
                placeholder="Received By (Staff name)"
                className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20"
              />
              <input
                type="text"
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                placeholder="Payment note (e.g. Advance paid on call)"
                className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20"
              />
            </div>

            {/* Order Creation Actions */}
            <div className="space-y-2 pt-3 border-t border-cocoa-500/10">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder('CONFIRM', false)}
                className="w-full py-3 px-4 rounded-2xl bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold flex items-center justify-center gap-2 shadow-pill disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Saving Order...' : 'Create & Confirm Order'}</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder('CONFIRM', true)}
                className="w-full py-2.5 px-4 rounded-2xl bg-charcoal-700 hover:bg-charcoal-800 text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Create &amp; Print Tax Invoice</span>
              </button>

              {orderSource === 'WALK_IN' && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitOrder('FULFILL', true)}
                  className="w-full py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Create &amp; Mark Walk-in Fulfilled</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitOrder('CREATE', false)}
                  className="py-2 px-3 rounded-xl border border-cocoa-500/20 font-bold text-charcoal-700 hover:bg-vanilla-100 disabled:opacity-50 cursor-pointer"
                >
                  Save Pending
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitOrder('DRAFT', false)}
                  className="py-2 px-3 rounded-xl border border-cocoa-500/20 font-bold text-cocoa-600 hover:bg-vanilla-100 flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Save Draft</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
