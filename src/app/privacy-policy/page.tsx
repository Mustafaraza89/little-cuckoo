import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { BRAND } from '@/lib/constants';
import { buildPageMetadata } from '@/lib/seo';
import { getStoreSettings } from '@/lib/site-config';
import Breadcrumbs from '@/components/ui/Breadcrumbs';

export const revalidate = 0;

export const metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description:
    'Privacy Policy and DPDP Act 2023 data protection disclosures for Little Cuckoo (ANANT GARMENTS, Rajkot, Gujarat).',
  path: '/privacy-policy',
});

export default async function PrivacyPolicyPage() {
  const settings = await getStoreSettings();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-8">
      <Breadcrumbs
        items={[
          { name: 'Home', path: '/' },
          { name: 'Privacy Policy', path: '/privacy-policy' },
        ]}
      />

      {/* Page Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-strawberry-100/70 text-strawberry-700 text-xs font-bold uppercase tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5 text-strawberry-500" />
          <span>Data Privacy &amp; Security</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl text-charcoal-700">Privacy Policy</h1>
        <p className="text-xs text-cocoa-500">Effective Date: November 1, 2026 | Last Updated: December 2026</p>
      </div>

      {/* Main Content Box */}
      <div className="bg-white p-6 sm:p-10 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-8 text-xs sm:text-sm text-cocoa-500 leading-relaxed">
        <section className="space-y-3">
          <h2 className="font-serif text-lg font-bold text-charcoal-700">1. Introduction &amp; Corporate Entity</h2>
          <p>
            Welcome to <strong>{settings.general.siteName}</strong> (&quot;we&quot;, &quot;our&quot;, &quot;us&quot;), operated by <strong>{settings.brand.legalName}</strong> (Proprietor: {settings.brand.proprietor}, GSTIN: <code className="font-mono text-charcoal-700">{settings.brand.gstin}</code>, UDYAM: <code className="font-mono text-charcoal-700">{settings.brand.udyam}</code>), headquartered at {settings.brand.addressLine1}, {settings.brand.addressRoad}, {settings.brand.city}, {settings.brand.state} - {settings.brand.pincode}, India.
          </p>
          <p>
            This policy explains how we collect, authenticate, store, and safeguard personal data in alignment with Indian Information Technology (Reasonable Security Practices and Procedures) Rules, 2011 and the Digital Personal Data Protection (DPDP) Act, 2023.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-lg font-bold text-charcoal-700">2. Account Registration, Google OAuth &amp; Email OTP</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong>Customer Accounts:</strong> When you register, we collect your full name, email address, optional mobile number, and hashed password. Accounts remain pending until verified.</li>
            <li><strong>Email / Mobile OTP Verification:</strong> One-time 6-digit verification codes are issued through Supabase Auth / configured transactional email providers strictly to confirm ownership of your email or phone. OTP codes expire automatically and are never exposed or stored in plain browser storage.</li>
            <li><strong>Google OAuth Sign-In:</strong> If you choose &quot;Continue with Google&quot;, Google shares only your verified name, email address, and profile identifier via OAuth 2.0 to create or link your parent account without creating duplicate profiles.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-lg font-bold text-charcoal-700">3. Data Storage, Cookies &amp; Analytics</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong>Supabase Database &amp; Media Storage:</strong> Customer orders, delivery addresses, saved wishlists, and contact enquiries are persisted in Supabase-hosted PostgreSQL databases protected by Row Level Security (RLS).</li>
            <li><strong>Essential Cookies:</strong> Used to preserve your authenticated session (<code className="font-mono text-charcoal-700">cuckoo_auth_token</code>) and shopping bag state.</li>
            <li><strong>Google Analytics 4 (GA4):</strong> With your consent, we measure anonymized storefront navigation and eCommerce events (such as product views and checkout steps). We never transmit email addresses, phone numbers, OTPs, or street addresses to analytics providers.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-lg font-bold text-charcoal-700">4. Payments, WhatsApp Ordering &amp; External Flipkart Links</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong>Payment Gateways:</strong> Online payments are processed only through verified payment channels configured by our store. <strong>Little Cuckoo never stores or inspects raw debit/credit card numbers, CVVs, or UPI PINs.</strong></li>
            <li><strong>WhatsApp Support &amp; Ordering:</strong> Clicking &quot;Order via WhatsApp&quot; or WhatsApp Care opens WhatsApp directly with a pre-filled product or cart summary. WhatsApp conversations are governed by WhatsApp&apos;s end-to-end encryption and privacy terms.</li>
            <li><strong>External Flipkart Listings:</strong> Selected product pages provide an informational &quot;View on Flipkart&quot; link. Little Cuckoo is an independent brand; purchases made on Flipkart are governed by Flipkart&apos;s privacy policy and terms.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="font-serif text-lg font-bold text-charcoal-700">5. Data Retention &amp; Customer Rights</h2>
          <p>
            Order tax invoices are retained as mandated under Indian GST law. You may request access to, correction of, or deletion of your customer account data at any time by contacting our Grievance Officer below.
          </p>
        </section>

        {settings.legal.privacyAdditionalHtml && (
          <section className="p-4 rounded-2xl bg-vanilla-50 border border-cocoa-500/10 text-charcoal-700">
            <h3 className="font-serif text-sm font-bold mb-1">Additional Store Notice</h3>
            <p className="whitespace-pre-line">{settings.legal.privacyAdditionalHtml}</p>
          </section>
        )}

        <section className="p-5 rounded-2xl bg-vanilla-100 border border-cocoa-500/10 space-y-3">
          <h2 className="font-serif text-base font-bold text-charcoal-700">6. Grievance Officer &amp; Support Contact</h2>
          <div className="text-xs space-y-1 font-medium text-charcoal-700">
            <p><strong>Proprietor / Grievance Officer:</strong> {settings.brand.proprietor}</p>
            <p><strong>Entity:</strong> {settings.brand.legalName} ({settings.general.siteName})</p>
            <p><strong>Email:</strong> <a href={`mailto:${settings.general.supportEmail}`} className="text-strawberry-600 underline">{settings.general.supportEmail}</a></p>
            <p><strong>Phone / WhatsApp:</strong> {settings.general.supportPhone}</p>
            <p><strong>Address:</strong> {settings.brand.addressLine1}, {settings.brand.addressRoad}, {settings.brand.city}, {settings.brand.state} - {settings.brand.pincode}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
