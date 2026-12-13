import { NextResponse } from 'next/server';
import { getStoreSettings } from '@/lib/site-config';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getStoreSettings();
    // Return only public storefront configuration; keep email & private payment flags stripped
    return NextResponse.json({
      success: true,
      settings: {
        general: settings.general,
        brand: settings.brand,
        seo: settings.seo,
        analytics: {
          gaMeasurementId: settings.analytics.gaMeasurementId,
          gaEnabled: settings.analytics.gaEnabled,
          consentRequired: settings.analytics.consentRequired,
        },
        whatsapp: settings.whatsapp,
        shippingTax: settings.shippingTax,
        legal: settings.legal,
        social: settings.social,
        payment: {
          codEnabled: settings.payment.codEnabled,
          onlineProvider: settings.payment.onlineProvider,
          prepaidDiscountPercent: settings.payment.prepaidDiscountPercent,
        },
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
