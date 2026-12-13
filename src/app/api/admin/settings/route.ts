import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { getStoreSettings, StoreSettingsPayload } from '@/lib/site-config';
import { getRazorpayConfigStatus } from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

const ALLOWED_SECTIONS: Array<keyof StoreSettingsPayload> = [
  'general',
  'brand',
  'seo',
  'analytics',
  'searchConsole',
  'whatsapp',
  'payment',
  'shippingTax',
  'email',
  'legal',
  'social',
];

export async function GET(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const settings = await getStoreSettings();
    const razorpay = getRazorpayConfigStatus();
    const envStatus = {
      razorpayConfigured: razorpay.configured,
      razorpayEnabled: razorpay.enabled,
      razorpayEnvironment: razorpay.environment,
      razorpayWebhookConfigured: razorpay.webhookConfigured,
      googleAuthEnabled: process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true',
      gaEnabled: Boolean(process.env.GA_ENABLED === 'true' && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID),
      resendConfigured: Boolean(process.env.RESEND_API_KEY),
      supabaseConnected: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    };

    return NextResponse.json({ success: true, settings, envStatus });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { section, data } = body as { section?: keyof StoreSettingsPayload; data?: any };

    if (section && data) {
      if (!ALLOWED_SECTIONS.includes(section)) {
        return NextResponse.json({ success: false, error: 'Invalid settings section' }, { status: 400 });
      }
      await prisma.websiteSetting.upsert({
        where: { key: section },
        update: { value: JSON.stringify(data) },
        create: { key: section, value: JSON.stringify(data) },
      });
    } else if (body.settings && typeof body.settings === 'object') {
      for (const sec of ALLOWED_SECTIONS) {
        if (body.settings[sec]) {
          await prisma.websiteSetting.upsert({
            where: { key: sec },
            update: { value: JSON.stringify(body.settings[sec]) },
            create: { key: sec, value: JSON.stringify(body.settings[sec]) },
          });
        }
      }
    } else {
      return NextResponse.json({ success: false, error: 'Settings payload missing' }, { status: 400 });
    }

    await prisma.auditLog.create({
      data: {
        userId: admin.userId,
        action: 'SETTINGS_UPDATE',
        targetType: 'WEBSITE_SETTING',
        targetId: section || 'ALL',
        details: JSON.stringify({ updatedBy: admin.email }),
      },
    });

    const updated = await getStoreSettings();
    return NextResponse.json({ success: true, settings: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
