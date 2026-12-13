'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import SafeImage from '@/components/ui/SafeImage';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Banknote,
  MessageCircle,
  Clock,
  ArrowRight,
  Lock,
  ChevronLeft,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import WhatsAppOrderButton from '@/components/whatsapp/WhatsAppOrderButton';
import { trackGaEvent, trackPurchaseOnce } from '@/lib/analytics';
import { formatPrice } from '@/lib/utils';
import { BRAND } from '@/lib/constants';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Delhi', 'Chandigarh',
];

declare global {
  interface Window {
    Razorpay?: any;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const settings = useStoreSettings();
  const { items, subtotal, discount, shippingFee, taxAmount, total, couponCode, clearCart } = useCart();

  const [step, setStep] = useState<'DETAILS' | 'PAYMENT'>('DETAILS');
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    street: '',
    apartment: '',
    city: 'Rajkot',
    state: 'Gujarat',
    postalCode: '360002',
    notes: '',
  });

  const onlineAvailable = Boolean(settings.payment.razorpayEnabled) && settings.payment.onlineProvider === 'RAZORPAY';
  const [selectedMode, setSelectedMode] = useState<'COD' | 'ONLINE' | 'WHATSAPP'>(
    onlineAvailable ? 'ONLINE' : settings.payment.codEnabled ? 'COD' : 'WHATSAPP'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (items.length > 0) {
      trackGaEvent('begin_checkout', {
        currency: 'INR',
        value: total,
        items: items.map((i) => ({
          item_id: i.sku,
          item_name: i.title,
          item_variant: `${i.size} / ${i.colorName}`,
          price: i.price,
          quantity: i.quantity,
        })),
      });
    }
  }, []);

  const prepaidDiscount =
    selectedMode === 'ONLINE' && onlineAvailable
      ? Math.round((subtotal - discount) * ((settings.payment.prepaidDiscountPercent || BRAND.prepaidDiscountPercent) / 100))
      : 0;
  const finalPayable = Math.max(0, total - prepaidDiscount);

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-2xl text-charcoal-700">Your bag is empty</h1>
        <p className="text-xs text-cocoa-500">Add some organic baby essentials to proceed with checkout.</p>
        <Link
          href="/shop"
          className="inline-block py-2.5 px-6 rounded-full bg-strawberry-400 text-white font-bold text-xs shadow-pill"
        >
          Explore Shop
        </Link>
      </div>
    );
  }

  const persistAndRedirectSuccess = (orderObj: any, orderNumber: string) => {
    try {
      window.sessionStorage.setItem(`lc_last_order_${orderNumber}`, JSON.stringify(orderObj));
    } catch {
      // ignore storage errors
    }

    trackPurchaseOnce(
      orderNumber,
      orderObj?.totalAmount ?? finalPayable,
      items.map((i) => ({
        item_id: i.sku,
        item_name: i.title,
        item_variant: `${i.size} / ${i.colorName}`,
        price: i.price,
        quantity: i.quantity,
      })),
      orderObj?.taxAmount ?? taxAmount,
      orderObj?.shippingFee ?? shippingFee
    );

    clearCart();
    router.push(`/order-success/${orderNumber}`);
  };

  const handleProceedToPaymentStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!formData.fullName.trim() || !formData.phone.trim() || !formData.email.trim()) {
      setError('Please complete your name, mobile number, and email address.');
      return;
    }
    if (!formData.street.trim() || !formData.city.trim() || !formData.postalCode.trim()) {
      setError('Please enter your complete delivery address.');
      return;
    }
    setStep('PAYMENT');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCompleteOrder = async () => {
    setError('');
    setLoading(true);

    try {
      // Mode 1: WhatsApp Order & Confirmation
      if (selectedMode === 'WHATSAPP') {
        const res = await fetch('/api/orders/whatsapp-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, sku: i.sku })),
            couponCode,
            customerName: formData.fullName,
            phone: formData.phone,
            sourceMode: 'CART',
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Could not initialize WhatsApp order request');
        }
        if (data.whatsappUrl && typeof window !== 'undefined') {
          window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
        }
        persistAndRedirectSuccess(data.order, data.orderNumber);
        return;
      }

      // Mode 2 & 3: Checkout endpoint (COD, live RAZORPAY, or TEMPORARY_PENDING when online gateway is unconfigured)
      const apiPaymentMethod =
        selectedMode === 'ONLINE'
          ? onlineAvailable
            ? 'RAZORPAY'
            : 'TEMPORARY_PENDING'
          : 'COD';

      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, sku: i.sku })),
          shippingAddress: formData,
          paymentMethod: apiPaymentMethod,
          couponCode,
          notes: formData.notes,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to create order');
      }

      // If Razorpay is active & requires interactive gateway payment screen
      if (data.requiresGateway && data.razorpayOrderId && data.keyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay Checkout window. Check internet or pick COD / Temporary Request.');
        }

        const rzp = new window.Razorpay({
          key: data.keyId,
          amount: data.amount,
          currency: data.currency || 'INR',
          name: BRAND.name,
          description: `Order ${data.orderNumber}`,
          order_id: data.razorpayOrderId,
          prefill: {
            name: formData.fullName,
            email: formData.email,
            contact: formData.phone,
          },
          theme: { color: '#F3848F' },
          handler: async (response: any) => {
            try {
              const verifyRes = await fetch('/api/payment/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderNumber: data.orderNumber,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                }),
              });
              const verifyJson = await verifyRes.json();
              if (!verifyRes.ok || !verifyJson.success) {
                throw new Error(verifyJson.error || 'Payment signature verification failed');
              }
              persistAndRedirectSuccess(
                {
                  ...data.order,
                  status: verifyJson.order.status,
                  paymentStatus: verifyJson.order.paymentStatus,
                  amountPaid: verifyJson.order.amountPaid,
                },
                data.orderNumber
              );
            } catch (vErr: any) {
              setError(vErr.message || 'Verification failed');
              setLoading(false);
            }
          },
          modal: {
            ondismiss: () => {
              setError('Payment popup closed before completion. You can retry or switch payment mode.');
              setLoading(false);
            },
          },
        });
        rzp.open();
        return;
      }

      // Direct COD or Temporary Confirmation -> Show Single-Page Thank You & Bill immediately
      persistAndRedirectSuccess(data.order, data.orderNumber);
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Top Progress Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <Link href="/shop" className="inline-flex items-center gap-1.5 text-xs font-semibold text-cocoa-500 hover:text-strawberry-600">
          <ChevronLeft className="w-4 h-4" />
          <span>Continue Shopping</span>
        </Link>

        <div className="flex items-center gap-2 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setStep('DETAILS')}
            className={`px-3 py-1 rounded-full border cursor-pointer ${
              step === 'DETAILS'
                ? 'bg-strawberry-400 text-white border-strawberry-400'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            1. Details {step === 'PAYMENT' ? '✓' : ''}
          </button>
          <span className="text-cocoa-300">→</span>
          <span
            className={`px-3 py-1 rounded-full border ${
              step === 'PAYMENT'
                ? 'bg-strawberry-400 text-white border-strawberry-400'
                : 'bg-white text-cocoa-400 border-cocoa-500/15'
            }`}
          >
            2. Payment Mode
          </span>
          <span className="text-cocoa-300">→</span>
          <span className="px-3 py-1 rounded-full border bg-white text-cocoa-400 border-cocoa-500/15">
            3. Thank You &amp; Bill
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* LEFT AREA */}
        <div className="lg:col-span-7 space-y-6">
          {step === 'DETAILS' ? (
            <form id="details-form" onSubmit={handleProceedToPaymentStep} className="space-y-6">
              {/* Step 1: Customer Contact */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
                <h1 className="font-serif text-xl sm:text-2xl text-charcoal-700">1. Customer Contact</h1>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-charcoal-700 mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.fullName}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      placeholder="e.g. Priya Patel"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-charcoal-700 mb-1">Mobile Number (for updates) *</label>
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="10-digit mobile number"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-charcoal-700 mb-1">Email Address (for Tax Invoice) *</label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="parent@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Shipping Address */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
                <h2 className="font-serif text-xl text-charcoal-700">2. Delivery Address</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-charcoal-700 mb-1">Street Address, Flat / House No. *</label>
                    <input
                      type="text"
                      required
                      value={formData.street}
                      onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                      placeholder="House / Apartment number, building, street"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-charcoal-700 mb-1">Apartment, Suite, Landmark (Optional)</label>
                    <input
                      type="text"
                      value={formData.apartment}
                      onChange={(e) => setFormData({ ...formData, apartment: e.target.value })}
                      placeholder="Near landmark or gate"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-charcoal-700 mb-1">City *</label>
                      <input
                        type="text"
                        required
                        value={formData.city}
                        onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        placeholder="City / Town"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-charcoal-700 mb-1">State *</label>
                      <select
                        value={formData.state}
                        onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400 bg-white"
                      >
                        {INDIAN_STATES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-charcoal-700 mb-1">PIN Code *</label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={formData.postalCode}
                        onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                        placeholder="6 digits"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-charcoal-700 mb-1">Order / Gift Notes (Optional)</label>
                    <input
                      type="text"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Baby gift message or delivery note..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3.5 px-6 rounded-full bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold text-xs sm:text-sm shadow-pill flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Proceed to Payment Mode Selection</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          ) : (
            /* STEP 2: DEDICATED PAYMENT SELECTION MODE SCREEN */
            <div className="space-y-6">
              {/* Address Review Pill */}
              <div className="bg-white p-4 sm:p-5 rounded-3xl border border-cocoa-500/10 shadow-soft flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-strawberry-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-charcoal-700">
                      Delivering to {formData.fullName} ({formData.phone})
                    </p>
                    <p className="text-cocoa-500">
                      {formData.street}
                      {formData.apartment ? `, ${formData.apartment}` : ''}, {formData.city}, {formData.state} - {formData.postalCode}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('DETAILS')}
                  className="px-3 py-1.5 rounded-full bg-vanilla-100 hover:bg-vanilla-200 text-charcoal-700 font-bold text-[11px] cursor-pointer"
                >
                  Edit Details
                </button>
              </div>

              {/* Payment Options */}
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-4">
                <h1 className="font-serif text-xl sm:text-2xl text-charcoal-700">Choose Payment Selection Mode</h1>
                <p className="text-xs text-cocoa-500">
                  Select how you would like to complete your order and generate your single-page tax bill.
                </p>

                <div className="space-y-3">
                  {/* Option 1: Cash on Delivery */}
                  {settings.payment.codEnabled && (
                    <label
                      className={`flex items-start gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                        selectedMode === 'COD'
                          ? 'border-strawberry-400 bg-strawberry-50/50 shadow-xs'
                          : 'border-cocoa-500/15 hover:border-cocoa-500/30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMode"
                        checked={selectedMode === 'COD'}
                        onChange={() => setSelectedMode('COD')}
                        className="mt-1 text-strawberry-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Banknote className="w-4 h-4 text-emerald-600" />
                            <span className="font-bold text-xs sm:text-sm text-charcoal-700">
                              Cash on Delivery (COD)
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                            Instant Confirmation
                          </span>
                        </div>
                        <p className="text-[11px] text-cocoa-500 mt-1">
                          Pay cash/UPI at delivery. Generates immediate order confirmation and printable single-page bill.
                        </p>
                      </div>
                    </label>
                  )}

                  {/* Option 2: Online Payment (Razorpay OR Temporary Confirmation Screen when Gateway Pending) */}
                  <label
                    className={`flex items-start gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                      selectedMode === 'ONLINE'
                        ? 'border-strawberry-400 bg-strawberry-50/50 shadow-xs'
                        : 'border-cocoa-500/15 hover:border-cocoa-500/30'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMode"
                      checked={selectedMode === 'ONLINE'}
                      onChange={() => setSelectedMode('ONLINE')}
                      className="mt-1 text-strawberry-500"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          {onlineAvailable ? (
                            <CreditCard className="w-4 h-4 text-strawberry-500" />
                          ) : (
                            <Clock className="w-4 h-4 text-amber-600" />
                          )}
                          <span className="font-bold text-xs sm:text-sm text-charcoal-700">
                            {onlineAvailable
                              ? 'Online Payment — UPI / Cards / Netbanking (Razorpay)'
                              : 'Online Payment (Gateway Integration Pending — Temporary Order & Bill)'}
                          </span>
                        </div>
                        {onlineAvailable ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                            Extra {settings.payment.prepaidDiscountPercent}% OFF
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                            Temporary Screen Mode
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-cocoa-500 mt-1">
                        {onlineAvailable
                          ? 'Opens official Razorpay secure payment window.'
                          : 'Razorpay credentials are not connected yet. Selecting this saves a temporary Payment Pending order and opens your Thank You screen & single-page printable bill right away.'}
                      </p>
                    </div>
                  </label>

                  {/* Option 3: WhatsApp Order & Manual UPI */}
                  {settings.whatsapp.enableOrdering && (
                    <label
                      className={`flex items-start gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                        selectedMode === 'WHATSAPP'
                          ? 'border-strawberry-400 bg-strawberry-50/50 shadow-xs'
                          : 'border-cocoa-500/15 hover:border-cocoa-500/30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMode"
                        checked={selectedMode === 'WHATSAPP'}
                        onChange={() => setSelectedMode('WHATSAPP')}
                        className="mt-1 text-strawberry-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <MessageCircle className="w-4 h-4 text-emerald-600" />
                            <span className="font-bold text-xs sm:text-sm text-charcoal-700">
                              Confirm &amp; Pay via WhatsApp (+91 {settings.whatsapp.businessPhone})
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                            Direct Assistance
                          </span>
                        </div>
                        <p className="text-[11px] text-cocoa-500 mt-1">
                          Sends your cart directly on WhatsApp and displays your Thank You screen &amp; single-page bill.
                        </p>
                      </div>
                    </label>
                  )}
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                    {error}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep('DETAILS')}
                    className="py-3 px-5 rounded-full border border-cocoa-500/20 text-xs font-bold text-charcoal-700 hover:bg-vanilla-100 cursor-pointer"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleCompleteOrder}
                    className="flex-1 py-3.5 px-6 rounded-full bg-strawberry-400 hover:bg-strawberry-500 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-pill flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>
                      {loading
                        ? 'Generating Order & Bill...'
                        : selectedMode === 'ONLINE' && onlineAvailable
                        ? `Pay ${formatPrice(finalPayable)} with Razorpay`
                        : selectedMode === 'ONLINE'
                        ? `Show Temporary Thank You & Single-Page Bill • ${formatPrice(finalPayable)}`
                        : selectedMode === 'WHATSAPP'
                        ? `Send on WhatsApp & View Bill • ${formatPrice(finalPayable)}`
                        : `Confirm COD Order & View Bill • ${formatPrice(finalPayable)}`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Order Summary */}
        <div className="lg:col-span-5 bg-white p-6 sm:p-8 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-6 lg:sticky lg:top-6">
          <h2 className="font-serif text-xl text-charcoal-700">Order Summary ({items.length})</h2>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.id} className="flex gap-3 text-xs">
                <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-vanilla-200 shrink-0">
                  <SafeImage src={item.imageUrl} alt={item.title} fill className="object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-charcoal-700 line-clamp-1">{item.title}</h4>
                  <p className="text-[11px] text-cocoa-500">
                    {item.size} • {item.colorName} • Qty: {item.quantity}
                  </p>
                  <p className="font-bold text-charcoal-700 mt-0.5">{formatPrice(item.price * item.quantity)}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-4 border-t border-cocoa-500/10 text-xs text-cocoa-500">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-medium text-charcoal-700">{formatPrice(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-600 font-medium">
                <span>Coupon ({couponCode})</span>
                <span>-{formatPrice(discount)}</span>
              </div>
            )}
            {prepaidDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-semibold">
                <span>Prepaid 5% Bonus Discount</span>
                <span>-{formatPrice(prepaidDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Pan-India Shipping</span>
              <span>{shippingFee === 0 ? <strong className="text-emerald-600">FREE</strong> : formatPrice(shippingFee)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-cocoa-300">
              <span>Estimated 5% GST (Included)</span>
              <span>{formatPrice(taxAmount)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-charcoal-700 pt-3 border-t border-cocoa-500/10">
              <span>Final Payable</span>
              <span className="text-strawberry-500 text-lg">{formatPrice(finalPayable)}</span>
            </div>
          </div>

          {step === 'DETAILS' && (
            <WhatsAppOrderButton
              sourceMode="CART"
              items={items.map((i) => ({
                variantId: i.variantId,
                sku: i.sku,
                quantity: i.quantity,
                title: i.title,
                price: i.price,
              }))}
              couponCode={couponCode}
              customerName={formData.fullName}
              phone={formData.phone}
              label="Quick Order via WhatsApp"
              className="rounded-full"
            />
          )}

          <p className="text-[11px] text-center text-cocoa-400">
            <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-emerald-600" />
            Compliant with Indian Consumer Protection (E-Commerce) Rules.
          </p>
        </div>
      </div>
    </div>
  );
}
