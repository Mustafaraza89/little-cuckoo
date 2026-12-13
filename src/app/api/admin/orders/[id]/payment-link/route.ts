import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { createRazorpayPaymentLink, getRazorpayConfigStatus } from '@/lib/razorpay';
import { roundMoney } from '@/lib/order-service';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const rzpStatus = getRazorpayConfigStatus();
  if (!rzpStatus.enabled) {
    return NextResponse.json(
      {
        success: false,
        code: 'RAZORPAY_DISABLED',
        error:
          'Razorpay Payment Links are disabled until RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_ENABLED=true are configured.',
      },
      { status: 503 }
    );
  }

  try {
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ orderNumber: params.id }, { id: params.id }],
      },
    });

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const balance = roundMoney(Math.max(0, order.totalAmount - order.amountPaid));
    const requestedAmount = body.amount ? roundMoney(Number(body.amount)) : balance;

    if (requestedAmount <= 0 || requestedAmount > balance) {
      return NextResponse.json(
        { success: false, error: `Invalid payment link amount. Outstanding balance is ₹${balance}.` },
        { status: 400 }
      );
    }

    const link = await createRazorpayPaymentLink({
      amountInRupees: requestedAmount,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.phone,
      customerEmail: order.guestEmail || undefined,
      description: `Little Cuckoo Order ${order.orderNumber}`,
    });

    await prisma.auditLog.create({
      data: {
        userId: admin.userId,
        action: 'RAZORPAY_PAYMENT_LINK_CREATE',
        targetType: 'ORDER',
        targetId: order.orderNumber,
        details: JSON.stringify({ amount: requestedAmount, linkId: link.id }),
      },
    });

    return NextResponse.json({
      success: true,
      paymentLinkId: link.id,
      shortUrl: link.short_url,
      amount: requestedAmount,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
