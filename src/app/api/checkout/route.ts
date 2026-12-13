import { NextRequest, NextResponse } from 'next/server';
import { getUserFromRequest } from '@/lib/auth';
import { getStoreSettings } from '@/lib/site-config';
import { getRazorpayConfigStatus, createRazorpayOrder } from '@/lib/razorpay';
import { createUnifiedOrder } from '@/lib/order-service';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    const settings = await getStoreSettings();
    const rzpStatus = getRazorpayConfigStatus();
    const body = await req.json();

    const {
      items,
      shippingAddress,
      paymentMethod = 'COD', // COD | RAZORPAY
      couponCode,
      notes,
    } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'Cart is empty' }, { status: 400 });
    }

    if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.phone || !shippingAddress.street) {
      return NextResponse.json(
        { success: false, error: 'Complete shipping address is required' },
        { status: 400 }
      );
    }

    if (paymentMethod === 'RAZORPAY') {
      if (!rzpStatus.enabled || settings.payment.onlineProvider !== 'RAZORPAY') {
        return NextResponse.json(
          {
            success: false,
            code: 'RAZORPAY_DISABLED',
            error:
              'Online payment (Razorpay) is currently pending activation. Please choose Cash on Delivery (COD) or Order via WhatsApp.',
          },
          { status: 403 }
        );
      }
    } else if (paymentMethod === 'COD' && !settings.payment.codEnabled) {
      return NextResponse.json(
        { success: false, error: 'Cash on Delivery is currently disabled.' },
        { status: 403 }
      );
    } else if (paymentMethod !== 'COD') {
      return NextResponse.json(
        { success: false, error: 'Unsupported payment method selected.' },
        { status: 400 }
      );
    }

    const order = await createUnifiedOrder({
      orderSource: 'WEBSITE',
      fulfillmentType: 'COURIER_SHIPPING',
      actionMode: paymentMethod === 'RAZORPAY' ? 'CREATE' : 'CONFIRM',
      customerId: user?.userId || null,
      customer: {
        name: shippingAddress.fullName,
        phone: shippingAddress.phone,
        email: shippingAddress.email || user?.email || null,
      },
      shippingAddress,
      items: items.map((i: any) => ({
        variantId: i.variantId,
        quantity: Number(i.quantity || 1),
      })),
      couponCode: couponCode || null,
      adminNotes: notes || null,
      payment: {
        method: paymentMethod === 'RAZORPAY' ? 'RAZORPAY' : 'COD',
      },
    });

    if (paymentMethod === 'RAZORPAY') {
      const rzpOrder = await createRazorpayOrder({
        amountInRupees: order.totalAmount,
        receipt: order.orderNumber,
        notes: { orderNumber: order.orderNumber },
      });

      return NextResponse.json({
        success: true,
        requiresGateway: true,
        orderNumber: order.orderNumber,
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: rzpStatus.keyIdPublic,
        order,
      });
    }

    return NextResponse.json({
      success: true,
      requiresGateway: false,
      orderNumber: order.orderNumber,
      order,
      message: 'Order placed with Cash on Delivery',
    });
  } catch (error: any) {
    console.error('Checkout error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
