import React from 'react';
import { getStoreSettings } from '@/lib/site-config';
import { getRazorpayConfigStatus } from '@/lib/razorpay';
import CreateManualOrderClient from '@/components/admin/CreateManualOrderClient';

export const revalidate = 0;

export default async function CreateManualOrderPage() {
  const settings = await getStoreSettings();
  const rzp = getRazorpayConfigStatus();

  return (
    <CreateManualOrderClient
      defaultShippingFee={settings.shippingTax.standardShippingFee}
      freeShippingThreshold={settings.shippingTax.freeShippingThreshold}
      defaultGstPercent={settings.shippingTax.defaultGstPercent}
      defaultCourier={settings.shippingTax.primaryCourier}
      razorpayEnabled={rzp.enabled}
      brandCity={settings.brand.city}
      brandState={settings.brand.state}
      brandPincode={settings.brand.pincode}
    />
  );
}
