import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { orderNumber: string } }
) {
  try {
    const { orderNumber } = params;
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ orderNumber }, { id: orderNumber }],
      },
      include: {
        items: true,
      },
    });

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, order });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { orderNumber: string } }
) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { orderNumber } = params;
    const body = await req.json();
    const { status, trackingNumber, courierName, paymentStatus, adminNotes } = body;

    const existing = await prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    const NON_DEDUCTED_STATUSES = ['PENDING', 'REQUEST_CREATED', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT'];
    const DEDUCTED_STATUSES = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

    const wasDeducted =
      DEDUCTED_STATUSES.includes(existing.status) &&
      existing.orderSource !== 'WHATSAPP'
        ? true
        : DEDUCTED_STATUSES.includes(existing.status);

    const willBeDeducted = status ? DEDUCTED_STATUSES.includes(status) : wasDeducted;
    const willBeCancelled = status === 'CANCELLED';

    const updated = await prisma.$transaction(async (tx) => {
      // If transitioning from unconfirmed WhatsApp/Pending request -> CONFIRMED/PROCESSING, deduct stock atomically
      if (!wasDeducted && willBeDeducted) {
        for (const item of existing.items) {
          const variant = await tx.productVariant.findUnique({ where: { id: item.variantId } });
          if (!variant || variant.stock < item.quantity) {
            throw new Error(
              `Insufficient stock to confirm ${item.productTitle} (${item.variantTitle}). Available: ${variant?.stock ?? 0}`
            );
          }

          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { decrement: item.quantity } },
          });

          await tx.inventoryTransaction.create({
            data: {
              variantId: item.variantId,
              type: 'ORDER_DEDUCT',
              quantityChange: -item.quantity,
              notes: `Confirmed ${existing.orderSource} order ${orderNumber}`,
            },
          });
        }
      }

      // If cancelling an order whose stock was previously deducted, restore inventory once
      if (wasDeducted && willBeCancelled) {
        for (const item of existing.items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });

          await tx.inventoryTransaction.create({
            data: {
              variantId: item.variantId,
              type: 'ORDER_CANCEL_RESTORE',
              quantityChange: item.quantity,
              notes: `Restored stock from cancelled order ${orderNumber}`,
            },
          });
        }
      }

      // Security check: Do not allow marking unverified online gateway payments as PAID without verified payment timestamp unless COD/WhatsApp manual reconciliation
      return tx.order.update({
        where: { orderNumber },
        data: {
          status: status || undefined,
          trackingNumber: trackingNumber !== undefined ? trackingNumber : undefined,
          courierName: courierName !== undefined ? courierName : undefined,
          paymentStatus: paymentStatus || undefined,
          paymentVerifiedAt: paymentStatus === 'PAID' && !existing.paymentVerifiedAt ? new Date() : undefined,
          adminNotes: adminNotes !== undefined ? adminNotes : undefined,
        },
        include: { items: true },
      });
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
