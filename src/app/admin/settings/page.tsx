import React from 'react';
import { getStoreSettings } from '@/lib/site-config';
import { getRazorpayConfigStatus } from '@/lib/razorpay';
import StoreSettingsClient from '@/components/admin/StoreSettingsClient';

export const revalidate = 0;

export default async function AdminSettingsPage() {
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
    supabaseConnected: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
  };

  return <StoreSettingsClient initialSettings={settings} envStatus={envStatus} />;
}
