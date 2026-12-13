import Razorpay from 'razorpay';
import crypto from 'crypto';

export interface RazorpayStatusSummary {
  provider: 'Razorpay';
  configured: boolean;
  enabled: boolean;
  environment: 'Not Configured' | 'Test' | 'Live';
  webhookConfigured: boolean;
  verificationStatus: 'Not Tested' | 'Ready';
  keyIdPublic?: string;
}

export function getRazorpayConfigStatus(): RazorpayStatusSummary {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  const enabledFlag = process.env.RAZORPAY_ENABLED === 'true';

  const hasValidKeys =
    Boolean(keyId && keySecret) &&
    !keyId.includes('mock') &&
    !keyId.includes('demo') &&
    !keySecret.includes('mock');

  let environment: RazorpayStatusSummary['environment'] = 'Not Configured';
  if (hasValidKeys) {
    environment = keyId.startsWith('rzp_live_') ? 'Live' : 'Test';
  }

  return {
    provider: 'Razorpay',
    configured: hasValidKeys,
    enabled: hasValidKeys && enabledFlag,
    environment,
    webhookConfigured: Boolean(webhookSecret),
    verificationStatus: hasValidKeys && enabledFlag ? 'Ready' : 'Not Tested',
    keyIdPublic: hasValidKeys ? keyId : undefined,
  };
}

export function getRazorpayClient(): Razorpay {
  const status = getRazorpayConfigStatus();
  if (!status.configured) {
    throw new Error('Razorpay credentials are pending configuration.');
  }
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

export async function createRazorpayOrder(params: {
  amountInRupees: number;
  receipt: string;
  notes?: Record<string, string>;
}) {
  const status = getRazorpayConfigStatus();
  if (!status.enabled) {
    throw new Error('Razorpay payment gateway is currently disabled until credentials are configured.');
  }

  const amountInPaise = Math.round(Number(params.amountInRupees) * 100);
  if (!Number.isFinite(amountInPaise) || amountInPaise <= 0) {
    throw new Error('Invalid payment amount in paise.');
  }

  const client = getRazorpayClient();
  return client.orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt: params.receipt,
    notes: params.notes || {},
  });
}

export function verifyRazorpayCheckoutSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!keySecret || !params.razorpayOrderId || !params.razorpayPaymentId || !params.razorpaySignature) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(params.razorpaySignature, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signatureHeader: string): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  if (!webhookSecret || !signatureHeader) return false;

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signatureHeader, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export async function createRazorpayPaymentLink(params: {
  amountInRupees: number;
  orderNumber: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  description: string;
}) {
  const status = getRazorpayConfigStatus();
  if (!status.enabled) {
    throw new Error('Razorpay credentials and activation are pending before Payment Links can be generated.');
  }

  const amountInPaise = Math.round(Number(params.amountInRupees) * 100);
  if (!Number.isFinite(amountInPaise) || amountInPaise <= 0) {
    throw new Error('Outstanding balance must be greater than zero to create a Payment Link.');
  }

  const client = getRazorpayClient();
  const payload: any = {
    amount: amountInPaise,
    currency: 'INR',
    accept_partial: true,
    description: params.description,
    reference_id: `${params.orderNumber}_${Date.now()}`,
    customer: {
      name: params.customerName,
      ...(params.customerPhone ? { contact: params.customerPhone } : {}),
      ...(params.customerEmail ? { email: params.customerEmail } : {}),
    },
    notify: {
      sms: Boolean(params.customerPhone),
      email: Boolean(params.customerEmail),
    },
    notes: {
      orderNumber: params.orderNumber,
      brand: 'Little Cuckoo',
    },
  };

  return (client.paymentLink as any).create(payload);
}
