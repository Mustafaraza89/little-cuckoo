import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createRazorpayOrder, getRazorpayConfigStatus } from '@/lib/razorpay';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { amount, receipt, orderNumber } = await req.json();

    const status = getRazorpayConfigStatus();
    if (!status.enabled) {
      return NextResponse.json(
        {
          success: false,
          code: 'RAZORPAY_DISABLED',
          error:
            'Razorpay online checkout is currently disabled pending merchant credentials and approval.',
        },
        { status: 503 }
      );
    }

    let finalAmount = Number(amount || 0);
    if (orderNumber) {
      const order = await prisma.order.findUnique({ where: { orderNumber } });
      if (!order) {
        return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      }
      finalAmount = Math.max(0, Math.round((order.totalAmount - order.amountPaid) * 100) / 100);
    }

    if (!finalAmount || finalAmount <= 0) {
      return NextResponse.json({ success: false, error: 'Invalid payable amount' }, { status: 400 });
    }

    const rzpOrder = await createRazorpayOrder({
      amountInRupees: finalAmount,
      receipt: receipt || orderNumber || `rcpt_${Date.now()}`,
      notes: {
        orderNumber: orderNumber || '',
        brand: 'Little Cuckoo',
      },
    });

    if (orderNumber) {
      await prisma.order.update({
        where: { orderNumber },
        data: {
          razorpayOrderId: rzpOrder.id,
          paymentProvider: 'RAZORPAY',
        },
      });
    }

    return NextResponse.json({
      success: true,
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: status.keyIdPublic,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
