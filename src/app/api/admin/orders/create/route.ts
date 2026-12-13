import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { createUnifiedOrder } from '@/lib/order-service';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Admin access required' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const adminUser = await prisma.user.findUnique({
      where: { id: admin.userId },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!adminUser || !['ADMIN', 'SUPER_ADMIN'].includes(adminUser.role)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Invalid admin role' }, { status: 403 });
    }

    const order = await createUnifiedOrder({
      orderSource: body.orderSource || 'MANUAL_ADMIN',
      fulfillmentType: body.fulfillmentType || 'COURIER_SHIPPING',
      actionMode: body.actionMode || 'CONFIRM',
      customerId: body.customerId || null,
      customer: {
        name: body.customer?.name || '',
        phone: body.customer?.phone || '',
        alternatePhone: body.customer?.alternatePhone || null,
        email: body.customer?.email || null,
        notes: body.customer?.notes || null,
      },
      shippingAddress: body.shippingAddress || null,
      billingAddress: body.billingAddress || null,
      items: Array.isArray(body.items) ? body.items : [],
      couponCode: body.couponCode || null,
      orderDiscountType: body.orderDiscountType || 'NONE',
      orderDiscountValue: Number(body.orderDiscountValue || 0),
      shippingOverride:
        body.shippingOverride !== undefined && body.shippingOverride !== null && body.shippingOverride !== ''
          ? Number(body.shippingOverride)
          : null,
      shippingWaived: Boolean(body.shippingWaived),
      courierName: body.courierName || null,
      trackingNumber: body.trackingNumber || null,
      estimatedDelivery: body.estimatedDelivery || null,
      deliveryNotes: body.deliveryNotes || null,
      adminNotes: body.adminNotes || null,
      priceOverrideNote: body.priceOverrideNote || null,
      payment: body.payment
        ? {
            method: body.payment.method || 'CASH',
            amountReceived: Number(body.payment.amountReceived || 0),
            transactionRef: body.payment.transactionRef || undefined,
            notes: body.payment.notes || undefined,
            receivedBy: body.payment.receivedBy || adminUser.name,
            paidAt: body.payment.paidAt || undefined,
          }
        : undefined,
      adminActor: {
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email || admin.email,
        role: adminUser.role,
      },
    });

    return NextResponse.json({
      success: true,
      orderNumber: order.orderNumber,
      order,
      message: `Manual order ${order.orderNumber} (${order.orderSource}) saved as ${order.status}.`,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
