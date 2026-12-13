'use client';

import React, { useState, useEffect } from 'react';
import {
  Settings,
  Building2,
  Search,
  BarChart3,
  Globe,
  MessageCircle,
  CreditCard,
  Truck,
  Mail,
  ShieldCheck,
  Share2,
  ArrowRightLeft,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { StoreSettingsPayload } from '@/lib/store-settings-types';

interface RedirectRule {
  id: string;
  sourcePath: string;
  destinationPath: string;
  statusCode: number;
  isActive: boolean;
  notes?: string | null;
}

interface EnvStatus {
  razorpayConfigured: boolean;
  razorpayEnabled: boolean;
  razorpayEnvironment: 'Not Configured' | 'Test' | 'Live';
  razorpayWebhookConfigured: boolean;
  googleAuthEnabled: boolean;
  gaEnabled: boolean;
  resendConfigured: boolean;
  supabaseConnected: boolean;
}

const TABS = [
  { id: 'general', label: 'General', icon: Settings },
  { id: 'brand', label: 'Brand', icon: Building2 },
  { id: 'seo', label: 'SEO', icon: Search },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'searchConsole', label: 'Search Console', icon: Globe },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'payment', label: 'Payments', icon: CreditCard },
  { id: 'shippingTax', label: 'Shipping & Tax', icon: Truck },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'legal', label: 'Legal Policies', icon: ShieldCheck },
  { id: 'social', label: 'Social Media', icon: Share2 },
  { id: 'redirects', label: '301 Redirects', icon: ArrowRightLeft },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function StoreSettingsClient({
  initialSettings,
  envStatus,
}: {
  initialSettings: StoreSettingsPayload;
  envStatus: EnvStatus;
}) {
  const [settings, setSettings] = useState<StoreSettingsPayload>(initialSettings);
  const [activeTab, setActiveTab] = useState<TabId>('general');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Redirects tab state
  const [redirects, setRedirects] = useState<RedirectRule[]>([]);
  const [newRedirect, setNewRedirect] = useState({
    sourcePath: '',
    destinationPath: '',
    statusCode: 301,
    notes: '',
  });
  const [redirectLoading, setRedirectLoading] = useState(false);

  useEffect(() => {
    if (activeTab === 'redirects') {
      loadRedirects();
    }
  }, [activeTab]);

  const loadRedirects = async () => {
    setRedirectLoading(true);
    try {
      const res = await fetch('/api/admin/redirects');
      const data = await res.json();
      if (data.success) setRedirects(data.rules);
    } catch {
      // ignore
    } finally {
      setRedirectLoading(false);
    }
  };

  const handleSaveSection = async (section: keyof StoreSettingsPayload) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section, data: settings[section] }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save settings');
      }
      setSettings(data.settings);
      setFeedback({ type: 'success', text: `Saved ${section} settings cleanly.` });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/redirects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newRedirect),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to add redirect');
      setRedirects((prev) => [data.rule, ...prev]);
      setNewRedirect({ sourcePath: '', destinationPath: '', statusCode: 301, notes: '' });
      setFeedback({ type: 'success', text: '301 redirect rule added.' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleDeleteRedirect = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/redirects?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setRedirects((prev) => prev.filter((r) => r.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const updateField = <K extends keyof StoreSettingsPayload>(
    section: K,
    field: keyof StoreSettingsPayload[K],
    value: any
  ) => {
    setSettings((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl text-charcoal-700">
          Store Settings &amp; Integrations
        </h1>
        <p className="text-xs text-cocoa-500 mt-1">
          Configure SEO, Google Analytics 4, Search Console, WhatsApp Ordering, Payments, Shipping &amp; Legal Policies. Secrets stay strictly in server environment variables.
        </p>
      </div>

      {/* Horizontal Tab Strip */}
      <div className="flex flex-wrap gap-2 pb-2 border-b border-cocoa-500/10">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setFeedback(null);
              }}
              className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? 'bg-strawberry-400 text-white shadow-pill'
                  : 'bg-white text-cocoa-600 border border-cocoa-500/15 hover:border-strawberry-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Active Tab Panel */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-6 text-xs">
        {activeTab === 'general' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">1. General Store Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Store Display Name" value={settings.general.siteName} onChange={(v) => updateField('general', 'siteName', v)} />
              <Field label="Tagline" value={settings.general.tagline} onChange={(v) => updateField('general', 'tagline', v)} />
              <Field label="Support Email" value={settings.general.supportEmail} onChange={(v) => updateField('general', 'supportEmail', v)} />
              <Field label="Support Helpline" value={settings.general.supportPhone} onChange={(v) => updateField('general', 'supportPhone', v)} />
              <Field label="Currency" value={settings.general.currency} onChange={(v) => updateField('general', 'currency', v)} />
              <Field label="Timezone" value={settings.general.timezone} onChange={(v) => updateField('general', 'timezone', v)} />
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('general')} />
          </div>
        )}

        {activeTab === 'brand' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">2. Registered Legal Brand Entity</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Legal Proprietorship Name" value={settings.brand.legalName} onChange={(v) => updateField('brand', 'legalName', v)} />
              <Field label="Proprietor" value={settings.brand.proprietor} onChange={(v) => updateField('brand', 'proprietor', v)} />
              <Field label="GSTIN" value={settings.brand.gstin} onChange={(v) => updateField('brand', 'gstin', v)} />
              <Field label="MSME UDYAM" value={settings.brand.udyam} onChange={(v) => updateField('brand', 'udyam', v)} />
              <Field label="Address Line 1" value={settings.brand.addressLine1} onChange={(v) => updateField('brand', 'addressLine1', v)} />
              <Field label="Road / Locality" value={settings.brand.addressRoad} onChange={(v) => updateField('brand', 'addressRoad', v)} />
              <Field label="City" value={settings.brand.city} onChange={(v) => updateField('brand', 'city', v)} />
              <Field label="State" value={settings.brand.state} onChange={(v) => updateField('brand', 'state', v)} />
              <Field label="PIN Code" value={settings.brand.pincode} onChange={(v) => updateField('brand', 'pincode', v)} />
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('brand')} />
          </div>
        )}

        {activeTab === 'seo' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">3. Global SEO &amp; Indexing Settings</h2>
            <div className="grid grid-cols-1 gap-4">
              <Field label="Default Homepage Title" value={settings.seo.defaultTitle} onChange={(v) => updateField('seo', 'defaultTitle', v)} />
              <Field label="Title Template" value={settings.seo.titleTemplate} onChange={(v) => updateField('seo', 'titleTemplate', v)} />
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Default Meta Description</label>
                <textarea
                  rows={3}
                  value={settings.seo.defaultDescription}
                  onChange={(e) => updateField('seo', 'defaultDescription', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs"
                />
              </div>
              <Field label="Default OG Social Image Path" value={settings.seo.defaultOgImage} onChange={(v) => updateField('seo', 'defaultOgImage', v)} />
              <Toggle
                label="Allow Search Engine Indexing (Production Only)"
                checked={settings.seo.allowIndexing}
                onChange={(v) => updateField('seo', 'allowIndexing', v)}
              />
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('seo')} />
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg text-charcoal-700">4. Google Analytics 4 (GA4)</h2>
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${envStatus.gaEnabled && settings.analytics.gaEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                {envStatus.gaEnabled && settings.analytics.gaEnabled ? 'Active' : 'Code Ready / Measurement ID Pending'}
              </span>
            </div>
            <p className="text-cocoa-500">
              Enter your owner-provided GA4 Measurement ID (e.g. <code>G-XXXXXXXXXX</code>). Development/localhost traffic, admin sessions, and PII (names, emails, phones, OTPs) are automatically excluded. Manual phone/walk-in orders stay in Supabase Reports and are never misreported as browser conversions.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="GA4 Measurement ID" value={settings.analytics.gaMeasurementId} placeholder="G-XXXXXXXXXX" onChange={(v) => updateField('analytics', 'gaMeasurementId', v)} />
            </div>
            <Toggle label="Enable GA4 eCommerce Tracking" checked={settings.analytics.gaEnabled} onChange={(v) => updateField('analytics', 'gaEnabled', v)} />
            <Toggle label="Show Cookie Consent Banner Before Analytics" checked={settings.analytics.consentRequired} onChange={(v) => updateField('analytics', 'consentRequired', v)} />
            <div className="p-3.5 rounded-2xl bg-vanilla-100 border border-cocoa-500/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-charcoal-700">Google Login (OAuth) Status:</span>
              <span className={`px-2.5 py-0.5 rounded-full font-bold ${envStatus.googleAuthEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                {envStatus.googleAuthEnabled ? 'Enabled (Supabase Provider Active)' : 'Code Ready / Configuration Pending'}
              </span>
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('analytics')} />
          </div>
        )}

        {activeTab === 'searchConsole' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">5. Google Search Console Verification</h2>
            <p className="text-cocoa-500">
              Paste the HTML meta tag verification code provided by Google Search Console (only the token content inside <code>content=&quot;...&quot;</code>).
            </p>
            <Field label="Google Site Verification Token" value={settings.searchConsole.googleSiteVerification} placeholder="e.g. abc123xyz..." onChange={(v) => updateField('searchConsole', 'googleSiteVerification', v)} />
            <Field label="Bing Webmaster Verification Token (Optional)" value={settings.searchConsole.bingSiteVerification} onChange={(v) => updateField('searchConsole', 'bingSiteVerification', v)} />
            <SaveButton saving={saving} onClick={() => handleSaveSection('searchConsole')} />
          </div>
        )}

        {activeTab === 'whatsapp' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">6. WhatsApp Business Ordering &amp; Support</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Country Code" value={settings.whatsapp.countryCode} placeholder="91" onChange={(v) => updateField('whatsapp', 'countryCode', v)} />
              <Field label="WhatsApp Business Phone" value={settings.whatsapp.businessPhone} placeholder="9824951223" onChange={(v) => updateField('whatsapp', 'businessPhone', v)} />
              <Field label="Business Display Name" value={settings.whatsapp.displayName} onChange={(v) => updateField('whatsapp', 'displayName', v)} />
              <Field label="Working Hours" value={settings.whatsapp.workingHours} onChange={(v) => updateField('whatsapp', 'workingHours', v)} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <Toggle label="Enable WhatsApp Ordering" checked={settings.whatsapp.enableOrdering} onChange={(v) => updateField('whatsapp', 'enableOrdering', v)} />
              <Toggle label="Enable WhatsApp Customer Support" checked={settings.whatsapp.enableSupport} onChange={(v) => updateField('whatsapp', 'enableSupport', v)} />
              <Toggle label="Show Floating Support Button" checked={settings.whatsapp.showFloatingButton} onChange={(v) => updateField('whatsapp', 'showFloatingButton', v)} />
              <Toggle label="Show Order via WhatsApp on Product Pages" checked={settings.whatsapp.showProductButton} onChange={(v) => updateField('whatsapp', 'showProductButton', v)} />
              <Toggle label="Show Order via WhatsApp in Cart & Checkout" checked={settings.whatsapp.showCartButton} onChange={(v) => updateField('whatsapp', 'showCartButton', v)} />
            </div>
            <div>
              <label className="block font-bold text-charcoal-700 mb-1">Default Support Greeting</label>
              <input
                type="text"
                value={settings.whatsapp.defaultSupportMessage}
                onChange={(e) => updateField('whatsapp', 'defaultSupportMessage', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
              />
            </div>
            <div>
              <label className="block font-bold text-charcoal-700 mb-1">Product Order Message Template (supports {'{{productName}}'}, {'{{sku}}'}, {'{{size}}'}, {'{{color}}'}, {'{{quantity}}'}, {'{{price}}'}, {'{{productUrl}}'})</label>
              <textarea
                rows={4}
                value={settings.whatsapp.productMessageTemplate}
                onChange={(e) => updateField('whatsapp', 'productMessageTemplate', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block font-bold text-charcoal-700 mb-1">Cart Order Message Template</label>
              <textarea
                rows={4}
                value={settings.whatsapp.cartMessageTemplate}
                onChange={(e) => updateField('whatsapp', 'cartMessageTemplate', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 font-mono text-[11px]"
              />
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('whatsapp')} />
          </div>
        )}

        {activeTab === 'payment' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">7. Razorpay Payment Gateway Configuration</h2>
            <div className="p-4 rounded-2xl bg-vanilla-100 border border-cocoa-500/10 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[11px]">
                <div className="bg-white p-2.5 rounded-xl border border-cocoa-500/10">
                  <span className="text-cocoa-400 block">Payment Provider</span>
                  <strong className="text-charcoal-700">Razorpay (Official SDK)</strong>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-cocoa-500/10">
                  <span className="text-cocoa-400 block">Configuration Status</span>
                  <strong className={envStatus.razorpayConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                    {envStatus.razorpayConfigured ? 'Keys Present' : 'Pending Credentials'}
                  </strong>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-cocoa-500/10">
                  <span className="text-cocoa-400 block">Activation Status</span>
                  <strong className={envStatus.razorpayEnabled ? 'text-emerald-700' : 'text-amber-700'}>
                    {envStatus.razorpayEnabled ? 'Enabled' : 'Disabled'}
                  </strong>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-cocoa-500/10">
                  <span className="text-cocoa-400 block">Environment</span>
                  <strong className="text-charcoal-700">{envStatus.razorpayEnvironment}</strong>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-cocoa-500/10">
                  <span className="text-cocoa-400 block">Webhook Status</span>
                  <strong className={envStatus.razorpayWebhookConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                    {envStatus.razorpayWebhookConfigured ? 'Secret Configured' : 'Pending'}
                  </strong>
                </div>
                <div className="bg-white p-2.5 rounded-xl border border-cocoa-500/10">
                  <span className="text-cocoa-400 block">Verification Status</span>
                  <strong className={envStatus.razorpayEnabled ? 'text-emerald-700' : 'text-amber-700'}>
                    {envStatus.razorpayEnabled ? 'Ready' : 'Not Tested (Pending Keys)'}
                  </strong>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 text-[11px] pt-1">
                <EnvBadge label="Razorpay Keys" ok={envStatus.razorpayConfigured} />
                <EnvBadge label="Webhook Secret" ok={envStatus.razorpayWebhookConfigured} />
                <EnvBadge label="Supabase Connection" ok={envStatus.supabaseConnected} />
              </div>
              <p className="text-[11px] text-cocoa-500">
                Set <code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>, <code>RAZORPAY_WEBHOOK_SECRET</code>, and <code>RAZORPAY_ENABLED=true</code> in Vercel / <code>.env.local</code> only after owner approval. Webhook URL: <code>/api/payment/razorpay/webhook</code>.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-charcoal-700 mb-1">Online Gateway Mode</label>
                <select
                  value={settings.payment.onlineProvider === 'RAZORPAY' ? 'RAZORPAY' : 'DISABLED'}
                  onChange={(e) => updateField('payment', 'onlineProvider', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 bg-white"
                >
                  <option value="DISABLED">Disabled (Pending Razorpay Credentials)</option>
                  <option value="RAZORPAY">Razorpay (Requires Verified API Keys &amp; RAZORPAY_ENABLED=true)</option>
                </select>
              </div>
              <Field
                label="Prepaid Discount %"
                value={String(settings.payment.prepaidDiscountPercent)}
                onChange={(v) => updateField('payment', 'prepaidDiscountPercent', Number(v) || 0)}
              />
            </div>
            <Toggle label="Enable Cash on Delivery (COD)" checked={settings.payment.codEnabled} onChange={(v) => updateField('payment', 'codEnabled', v)} />
            <Toggle label="Require Admin Bank Reconciliation Before Dispatch" checked={settings.payment.requireAdminBankReconciliation} onChange={(v) => updateField('payment', 'requireAdminBankReconciliation', v)} />
            <SaveButton saving={saving} onClick={() => handleSaveSection('payment')} />
          </div>
        )}

        {activeTab === 'shippingTax' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">8. Shipping Thresholds &amp; GST Settings</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Free Shipping Threshold (₹)" value={String(settings.shippingTax.freeShippingThreshold)} onChange={(v) => updateField('shippingTax', 'freeShippingThreshold', Number(v) || 0)} />
              <Field label="Standard Shipping Fee (₹)" value={String(settings.shippingTax.standardShippingFee)} onChange={(v) => updateField('shippingTax', 'standardShippingFee', Number(v) || 0)} />
              <Field label="Primary Courier Partner" value={settings.shippingTax.primaryCourier} onChange={(v) => updateField('shippingTax', 'primaryCourier', v)} />
              <Field label="Default GST (%)" value={String(settings.shippingTax.defaultGstPercent)} onChange={(v) => updateField('shippingTax', 'defaultGstPercent', Number(v) || 5)} />
              <Field label="Default HSN Code" value={settings.shippingTax.defaultHsnCode} onChange={(v) => updateField('shippingTax', 'defaultHsnCode', v)} />
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('shippingTax')} />
          </div>
        )}

        {activeTab === 'email' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">9. Transactional Email Delivery</h2>
            <div className="p-3 rounded-2xl bg-vanilla-100 border border-cocoa-500/10 flex items-center gap-3">
              <EnvBadge label="Resend / SMTP API Key" ok={envStatus.resendConfigured} />
              <span className="text-[11px] text-cocoa-500">Configure SMTP in Supabase Dashboard → Authentication → SMTP Settings for OTP delivery.</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Sender Name" value={settings.email.fromName} onChange={(v) => updateField('email', 'fromName', v)} />
              <Field label="Sender Email" value={settings.email.fromEmail} onChange={(v) => updateField('email', 'fromEmail', v)} />
              <Field label="Reply-To Email" value={settings.email.replyToEmail} onChange={(v) => updateField('email', 'replyToEmail', v)} />
              <Field label="Delivery Note" value={settings.email.providerNote} onChange={(v) => updateField('email', 'providerNote', v)} />
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('email')} />
          </div>
        )}

        {activeTab === 'legal' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">10. Legal Policies Custom Store Notices</h2>
            <p className="text-cocoa-500">Additional compliance notices appended cleanly to the public legal policy pages.</p>
            <div>
              <label className="block font-bold text-charcoal-700 mb-1">Privacy Policy Additional Notice</label>
              <textarea
                rows={4}
                value={settings.legal.privacyAdditionalHtml}
                onChange={(e) => updateField('legal', 'privacyAdditionalHtml', e.target.value)}
                placeholder="Optional addendum displayed on /privacy-policy"
                className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
              />
            </div>
            <div>
              <label className="block font-bold text-charcoal-700 mb-1">Terms of Service Additional Notice</label>
              <textarea
                rows={3}
                value={settings.legal.termsAdditionalHtml}
                onChange={(e) => updateField('legal', 'termsAdditionalHtml', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20"
              />
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('legal')} />
          </div>
        )}

        {activeTab === 'social' && (
          <div className="space-y-4">
            <h2 className="font-serif text-lg text-charcoal-700">11. Social Media &amp; Marketplace Storefronts</h2>
            <div className="grid grid-cols-1 gap-4">
              <Field label="Instagram URL" value={settings.social.instagramUrl} placeholder="https://instagram.com/..." onChange={(v) => updateField('social', 'instagramUrl', v)} />
              <Field label="Facebook Page URL" value={settings.social.facebookUrl} placeholder="https://facebook.com/..." onChange={(v) => updateField('social', 'facebookUrl', v)} />
              <Field label="Flipkart Seller Store URL" value={settings.social.flipkartStoreUrl} placeholder="https://www.flipkart.com/..." onChange={(v) => updateField('social', 'flipkartStoreUrl', v)} />
            </div>
            <SaveButton saving={saving} onClick={() => handleSaveSection('social')} />
          </div>
        )}

        {activeTab === 'redirects' && (
          <div className="space-y-5">
            <h2 className="font-serif text-lg text-charcoal-700">12. Permanent 301 Redirect Manager</h2>
            <p className="text-cocoa-500">
              Default framework 301 redirects are already active for <code>/products/*</code>, <code>/collections/*</code>, <code>/terms</code>, and <code>/faq</code>. Add custom migrated URL rules below.
            </p>
            <form onSubmit={handleAddRedirect} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-vanilla-50 p-4 rounded-2xl border border-cocoa-500/10">
              <div className="sm:col-span-4">
                <label className="block font-bold text-charcoal-700 mb-1">Old Source Path *</label>
                <input
                  type="text"
                  required
                  value={newRedirect.sourcePath}
                  onChange={(e) => setNewRedirect({ ...newRedirect, sourcePath: e.target.value })}
                  placeholder="/old-romper-slug"
                  className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block font-bold text-charcoal-700 mb-1">New Destination *</label>
                <input
                  type="text"
                  required
                  value={newRedirect.destinationPath}
                  onChange={(e) => setNewRedirect({ ...newRedirect, destinationPath: e.target.value })}
                  placeholder="/product/cloudsoft-organic-cotton-ribbed-romper"
                  className="w-full px-3 py-2 rounded-xl border border-cocoa-500/20 bg-white"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-strawberry-400 hover:bg-strawberry-500 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add 301 Rule</span>
                </button>
              </div>
            </form>

            {redirectLoading ? (
              <p className="text-cocoa-400">Loading redirect rules...</p>
            ) : redirects.length === 0 ? (
              <p className="text-cocoa-400">No custom redirect rules recorded yet.</p>
            ) : (
              <div className="divide-y divide-cocoa-500/10 border border-cocoa-500/10 rounded-2xl overflow-hidden">
                {redirects.map((r) => (
                  <div key={r.id} className="p-3.5 flex items-center justify-between gap-4 bg-white">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-charcoal-700">{r.sourcePath}</span>
                      <span className="mx-2 text-cocoa-400">&rarr;</span>
                      <span className="font-mono text-strawberry-600">{r.destinationPath}</span>
                      <span className="ml-2 px-2 py-0.5 rounded bg-vanilla-200 text-[10px] font-bold">{r.statusCode}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRedirect(r.id)}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      aria-label="Delete redirect"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block font-bold text-charcoal-700 mb-1">{label}</label>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
      />
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded accent-strawberry-500"
      />
      <span className="font-semibold text-charcoal-700">{label}</span>
    </label>
  );
}

function SaveButton({ saving, onClick }: { saving: boolean; onClick: () => void }) {
  return (
    <div className="pt-2">
      <button
        type="button"
        onClick={onClick}
        disabled={saving}
        className="py-2.5 px-6 rounded-full bg-strawberry-400 hover:bg-strawberry-500 disabled:opacity-50 text-white font-bold text-xs shadow-pill inline-flex items-center gap-2 cursor-pointer"
      >
        {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        <span>{saving ? 'Saving...' : 'Save Settings'}</span>
      </button>
    </div>
  );
}

function EnvBadge({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      className={`px-2.5 py-1 rounded-full font-bold ${
        ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
      }`}
    >
      {ok ? `✓ ${label}: Set` : `⚠ ${label}: Not Set`}
    </span>
  );
}
