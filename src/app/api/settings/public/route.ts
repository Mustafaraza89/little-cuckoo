import { NextResponse } from 'next/server';
import { getStoreSettings } from '@/lib/site-config';
import { getRazorpayConfigStatus } from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getStoreSettings();
    const razorpay = getRazorpayConfigStatus();
    const onlineProvider = razorpay.enabled && settings.payment.onlineProvider === 'RAZORPAY' ? 'RAZORPAY' : 'DISABLED';

    // Return only public storefront configuration; keep secrets & admin-only flags stripped
    return NextResponse.json({
      success: true,
      settings: {
        general: settings.general,
        brand: settings.brand,
        seo: settings.seo,
        analytics: {
          gaMeasurementId: settings.analytics.gaMeasurementId,
          gaEnabled: settings.analytics.gaEnabled && process.env.GA_ENABLED === 'true',
          consentRequired: settings.analytics.consentRequired,
        },
        whatsapp: settings.whatsapp,
        shippingTax: settings.shippingTax,
        legal: settings.legal,
        social: settings.social,
        payment: {
          codEnabled: settings.payment.codEnabled,
          onlineProvider,
          razorpayEnabled: razorpay.enabled,
          prepaidDiscountPercent: settings.payment.prepaidDiscountPercent,
        },
      },
      features: {
        googleAuthEnabled: process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true',
        razorpayEnabled: razorpay.enabled,
        gaEnabled: Boolean(settings.analytics.gaEnabled && process.env.GA_ENABLED === 'true' && (settings.analytics.gaMeasurementId || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID)),
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
