'use client';

import React, { useState } from 'react';
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { trackGaEvent } from '@/lib/analytics';

export default function ContactPage() {
  const settings = useStoreSettings();
  const [submitted, setSubmitted] = useState(false);
  const [enquiryId, setEnquiryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: 'Order & Sizing Inquiry',
    orderNumber: '',
    message: '',
    website: '', // hidden honeypot
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit your inquiry. Please try again.');
      }

      trackGaEvent('contact_form_submit', {
        subject: formData.subject,
      });

      setEnquiryId(data.enquiryId);
      setSubmitted(true);
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: 'Order & Sizing Inquiry',
        orderNumber: '',
        message: '',
        website: '',
      });
    } catch (err: any) {
      setError(err.message || 'Submission failed. Please verify your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20 space-y-12">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="text-xs font-bold text-strawberry-500 uppercase tracking-widest">
          We are Here to Help
        </span>
        <h1 className="font-serif text-3xl sm:text-5xl text-charcoal-700">
          Get in Touch
        </h1>
        <p className="text-xs sm:text-sm text-cocoa-500 leading-relaxed">
          Have questions about baby sizing, hospital bag essentials, or your order? Connect with our dedicated support team in Rajkot, Gujarat.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Contact Information & Factory Details */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-vanilla-100 rounded-3xl p-6 sm:p-8 border border-cocoa-500/10 space-y-6 shadow-soft">
            <h2 className="font-serif text-xl text-charcoal-700">
              Manufacturing &amp; Corporate HQ
            </h2>

            <div className="space-y-4 text-xs text-charcoal-700">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-strawberry-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-charcoal-700">{settings.brand.legalName}</p>
                  <p className="text-cocoa-500">{settings.brand.addressLine1}, {settings.brand.addressRoad}</p>
                  <p className="text-cocoa-500">{settings.brand.city}, {settings.brand.state} — {settings.brand.pincode}</p>
                  <span className="inline-block mt-1 font-mono text-[10px] bg-white px-2 py-0.5 rounded border border-cocoa-500/10 text-cocoa-600">
                    GSTIN: {settings.brand.gstin}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-strawberry-500 shrink-0" />
                <div>
                  <p className="font-bold">Customer Helpline &amp; WhatsApp</p>
                  <a href={`tel:${settings.general.supportPhone}`} className="text-cocoa-500 hover:text-strawberry-600 font-mono">
                    {settings.general.supportPhone}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-strawberry-500 shrink-0" />
                <div>
                  <p className="font-bold">Official Email Support</p>
                  <a href={`mailto:${settings.general.supportEmail}`} className="text-cocoa-500 hover:text-strawberry-600">
                    {settings.general.supportEmail}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-strawberry-500 shrink-0" />
                <div>
                  <p className="font-bold">Operating Hours</p>
                  <p className="text-cocoa-500">{settings.whatsapp.workingHours}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-strawberry-50/70 rounded-3xl p-6 border border-strawberry-200/50 flex items-start gap-3 text-xs text-cocoa-700">
            <Sparkles className="w-5 h-5 text-strawberry-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-strawberry-800">Direct From Manufacturer</p>
              <p className="text-cocoa-500 mt-0.5">
                All Little Cuckoo baby apparel is stitched under strict hygiene standards at our own workshop in Rajkot. No middlemen, purest organic cotton.
              </p>
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-10 border border-cocoa-500/10 shadow-soft">
          {submitted ? (
            <div className="py-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="font-serif text-2xl text-charcoal-700">Thank you for reaching out!</h2>
              <p className="text-xs text-cocoa-500 max-w-sm mx-auto">
                Your inquiry{enquiryId ? ` (Ref: ${enquiryId.slice(-8).toUpperCase()})` : ''} has been logged with our Rajkot care team. We will respond within 24 business hours.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="py-2.5 px-6 rounded-full bg-vanilla-200 hover:bg-strawberry-400 hover:text-white text-charcoal-700 text-xs font-bold transition-all cursor-pointer"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 text-xs">
              <h2 className="font-serif text-xl text-charcoal-700 mb-2">Send Us a Direct Message</h2>

              {/* Honeypot trap */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                className="hidden"
                aria-hidden="true"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-cocoa-700 mb-1">Your Full Name *</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Priya Patel"
                    className="w-full px-3.5 py-2.5 bg-vanilla-50 border border-cocoa-500/15 rounded-xl focus:outline-none focus:border-strawberry-400"
                  />
                </div>

                <div>
                  <label className="block font-bold text-cocoa-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="priya@example.com"
                    className="w-full px-3.5 py-2.5 bg-vanilla-50 border border-cocoa-500/15 rounded-xl focus:outline-none focus:border-strawberry-400"
                  />
                </div>

                <div>
                  <label className="block font-bold text-cocoa-700 mb-1">Phone Number (Optional)</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 bg-vanilla-50 border border-cocoa-500/15 rounded-xl focus:outline-none focus:border-strawberry-400"
                  />
                </div>

                <div>
                  <label className="block font-bold text-cocoa-700 mb-1">Order Number (Optional)</label>
                  <input
                    type="text"
                    value={formData.orderNumber}
                    onChange={(e) => setFormData({ ...formData, orderNumber: e.target.value })}
                    placeholder="e.g. LC-2026-..."
                    className="w-full px-3.5 py-2.5 bg-vanilla-50 border border-cocoa-500/15 rounded-xl focus:outline-none focus:border-strawberry-400"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-cocoa-700 mb-1">Subject *</label>
                  <select
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-vanilla-50 border border-cocoa-500/15 rounded-xl focus:outline-none focus:border-strawberry-400"
                  >
                    <option value="Order & Sizing Inquiry">Order &amp; Sizing Inquiry</option>
                    <option value="Shipping & Delivery Status">Shipping &amp; Delivery Status</option>
                    <option value="Return / Exchange Request">Return / Exchange Request</option>
                    <option value="Bulk & Gift Hamper Customization">Bulk &amp; Gift Hamper Customization</option>
                    <option value="Feedback & Craftsmanship">Feedback &amp; Craftsmanship</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-cocoa-700 mb-1">How can we assist you? *</label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Share details about the baby's age, sizing, or your query..."
                  className="w-full px-3.5 py-2.5 bg-vanilla-50 border border-cocoa-500/15 rounded-xl focus:outline-none focus:border-strawberry-400"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="py-3 px-8 rounded-full bg-strawberry-400 hover:bg-strawberry-500 disabled:opacity-50 text-white font-bold text-xs shadow-pill transition-all flex items-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Sending Inquiry...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit Message</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
