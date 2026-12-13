import React from 'react';
import { getStoreSettings } from '@/lib/site-config';
import StoreSettingsClient from '@/components/admin/StoreSettingsClient';

export const revalidate = 0;

export default async function AdminSettingsPage() {
  const settings = await getStoreSettings();
  const envStatus = {
    razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    youpiConfigured: Boolean(process.env.YOUPI_API_URL && process.env.YOUPI_MERCHANT_API_KEY),
    resendConfigured: Boolean(process.env.RESEND_API_KEY),
    supabaseConnected: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
  };

  return <StoreSettingsClient initialSettings={settings} envStatus={envStatus} />;
}
