import { BRAND } from '@/lib/constants';

export interface StoreSettingsPayload {
  general: {
    siteName: string;
    tagline: string;
    supportEmail: string;
    supportPhone: string;
    currency: string;
    timezone: string;
  };
  brand: {
    legalName: string;
    proprietor: string;
    gstin: string;
    udyam: string;
    addressLine1: string;
    addressRoad: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  seo: {
    defaultTitle: string;
    titleTemplate: string;
    defaultDescription: string;
    defaultKeywords: string;
    defaultOgImage: string;
    allowIndexing: boolean;
  };
  analytics: {
    gaMeasurementId: string;
    gaEnabled: boolean;
    consentRequired: boolean;
  };
  searchConsole: {
    googleSiteVerification: string;
    bingSiteVerification: string;
  };
  whatsapp: {
    businessPhone: string;
    countryCode: string;
    displayName: string;
    enableOrdering: boolean;
    enableSupport: boolean;
    showFloatingButton: boolean;
    showProductButton: boolean;
    showCartButton: boolean;
    defaultSupportMessage: string;
    productMessageTemplate: string;
    cartMessageTemplate: string;
    workingHours: string;
  };
  payment: {
    codEnabled: boolean;
    onlineProvider: 'DISABLED' | 'RAZORPAY';
    razorpayEnabled?: boolean;
    prepaidDiscountPercent: number;
    requireAdminBankReconciliation: boolean;
  };
  shippingTax: {
    freeShippingThreshold: number;
    standardShippingFee: number;
    primaryCourier: string;
    defaultGstPercent: number;
    defaultHsnCode: string;
  };
  email: {
    fromName: string;
    fromEmail: string;
    replyToEmail: string;
    providerNote: string;
  };
  legal: {
    privacyAdditionalHtml: string;
    termsAdditionalHtml: string;
    shippingAdditionalHtml: string;
    returnAdditionalHtml: string;
  };
  social: {
    instagramUrl: string;
    facebookUrl: string;
    flipkartStoreUrl: string;
  };
}

export const DEFAULT_STORE_SETTINGS: StoreSettingsPayload = {
  general: {
    siteName: BRAND.name,
    tagline: BRAND.tagline,
    supportEmail: BRAND.email,
    supportPhone: BRAND.phone,
    currency: 'INR',
    timezone: 'Asia/Kolkata',
  },
  brand: {
    legalName: BRAND.legalName,
    proprietor: BRAND.proprietor,
    gstin: BRAND.gstin,
    udyam: BRAND.udyam,
    addressLine1: BRAND.address.line1,
    addressRoad: BRAND.address.road,
    city: BRAND.address.city,
    state: BRAND.address.state,
    pincode: BRAND.address.pincode,
    country: BRAND.address.country,
  },
  seo: {
    defaultTitle: 'Little Cuckoo | Premium Baby Clothing & Newborn Essentials',
    titleTemplate: '%s | Little Cuckoo',
    defaultDescription:
      'Pure 100% GOTS certified combed organic cotton baby apparel. Hypoallergenic, azo-free dyes, crafted in Rajkot, Gujarat by Anant Garments.',
    defaultKeywords:
      'organic baby clothing India, newborn essentials, GOTS cotton baby rompers, baby gift sets, Little Cuckoo, Anant Garments Rajkot',
    defaultOgImage: '/opengraph-image',
    allowIndexing: process.env.VERCEL_ENV ? process.env.VERCEL_ENV === 'production' : true,
  },
  analytics: {
    gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '',
    gaEnabled: Boolean(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID),
    consentRequired: true,
  },
  searchConsole: {
    googleSiteVerification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '',
    bingSiteVerification: '',
  },
  whatsapp: {
    businessPhone: BRAND.phone.replace(/[^\d]/g, '').replace(/^91/, ''),
    countryCode: '91',
    displayName: 'Little Cuckoo Care',
    enableOrdering: true,
    enableSupport: true,
    showFloatingButton: true,
    showProductButton: true,
    showCartButton: true,
    defaultSupportMessage: 'Hello Little Cuckoo! I need assistance with baby clothing sizing or an order.',
    productMessageTemplate:
      'Hello Little Cuckoo!\n\nI would like to order the following product:\n\nProduct: {{productName}}\nSKU: {{sku}}\nSize: {{size}}\nColor: {{color}}\nQuantity: {{quantity}}\nPrice: ₹{{price}}\n\nProduct Link:\n{{productUrl}}\n\nPlease confirm availability, delivery charges and payment options.\n\nThank you!',
    cartMessageTemplate:
      'Hello Little Cuckoo!\n\nI would like to place a cart order request:\n\nOrder Reference: {{orderRef}}\n{{itemsList}}\n\nSubtotal: ₹{{subtotal}}\nDiscount: ₹{{discount}}\nEstimated Shipping: {{shipping}}\nEstimated Tax (Incl.): ₹{{tax}}\nEstimated Total: ₹{{total}}\n\nPlease confirm availability, delivery charges and payment options.\n\nThank you!',
    workingHours: 'Mon–Sat, 9:30 AM – 7:00 PM IST',
  },
  payment: {
    codEnabled: true,
    onlineProvider: 'DISABLED',
    prepaidDiscountPercent: BRAND.prepaidDiscountPercent,
    requireAdminBankReconciliation: true,
  },
  shippingTax: {
    freeShippingThreshold: BRAND.freeShippingThreshold,
    standardShippingFee: BRAND.standardShippingFee,
    primaryCourier: 'Delhivery Express',
    defaultGstPercent: 5,
    defaultHsnCode: '6111',
  },
  email: {
    fromName: 'Little Cuckoo Care',
    fromEmail: BRAND.email,
    replyToEmail: BRAND.email,
    providerNote: 'Configure SMTP / Resend credentials in server environment variables.',
  },
  legal: {
    privacyAdditionalHtml: '',
    termsAdditionalHtml: '',
    shippingAdditionalHtml: '',
    returnAdditionalHtml: '',
  },
  social: {
    instagramUrl: '',
    facebookUrl: '',
    flipkartStoreUrl: '',
  },
};

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured && !configured.includes('localhost')) {
    return configured.replace(/\/+$/, '');
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/\/+$/, '')}`;
  }
  if (process.env.VERCEL_URL && process.env.VERCEL_ENV === 'production') {
    return `https://${process.env.VERCEL_URL.replace(/\/+$/, '')}`;
  }
  return configured ? configured.replace(/\/+$/, '') : 'https://little-cuckoo.vercel.app';
}
