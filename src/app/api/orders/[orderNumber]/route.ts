import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin, getUserFromRequest } from '@/lib/auth';
import {
  recordManualOrderPayment,
  roundMoney,
  transitionOrderStatus,
} from '@/lib/order-service';
import { getStoreSettings } from '@/lib/site-config';
import { BRAND } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { orderNumber: string } }
) {
  try {
    const { orderNumber } = params;
    const admin = requireAdmin(req);
    const user = getUserFromRequest(req);

    const order = await prisma.order.findFirst({
      where: {
        OR: [{ orderNumber }, { id: orderNumber }],
      },
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    // Admin sees full order; customer only sees own order if logged in
    if (!admin && user && order.userId && order.userId !== user.userId) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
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
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { orderNumber } = params;
    const body = await req.json();
    const adminUser = await prisma.user.findUnique({
      where: { id: admin.userId },
      select: { id: true, name: true, role: true },
    });
    const adminActor = {
      id: adminUser?.id || admin.userId,
      name: adminUser?.name || admin.email,
    };

    // Action 1: Record a manual payment (Cash / Manual UPI / Bank Transfer / Shop Card / COD)
    if (body.action === 'RECORD_PAYMENT' && body.payment) {
      const updated = await recordManualOrderPayment({
        orderNumber,
        amount: Number(body.payment.amount || 0),
        paymentMethod: body.payment.paymentMethod || 'CASH',
        transactionRef: body.payment.transactionRef,
        notes: body.payment.notes,
        receivedBy: body.payment.receivedBy || adminActor.name,
        paidAt: body.payment.paidAt,
        adminActor,
      });
      return NextResponse.json({ success: true, order: updated });
    }

    // Action 2: Edit customer / shipping / discount / notes / items on eligible non-closed orders
    if (body.action === 'EDIT_ORDER') {
      const existing = await prisma.order.findUnique({
        where: { orderNumber },
        include: { items: true },
      });
      if (!existing) {
        return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      }
      if (['CANCELLED', 'RETURNED'].includes(existing.status)) {
        return NextResponse.json(
          { success: false, error: 'Cancelled or returned orders cannot be modified directly.' },
          { status: 400 }
        );
      }

      const settings = await getStoreSettings();
      const gstPercent = settings.shippingTax.defaultGstPercent || 5;

      const updated = await prisma.$transaction(async (tx) => {
        let nextSubtotal = existing.subtotal;
        let nextDiscount =
          body.discount !== undefined ? Math.max(0, roundMoney(body.discount)) : existing.discount;
        let nextShippingFee =
          body.shippingFee !== undefined ? Math.max(0, roundMoney(body.shippingFee)) : existing.shippingFee;

        // If items array supplied, validate and apply stock delta safely for non-delivered orders
        if (Array.isArray(body.items) && body.items.length > 0 && !['DELIVERED', 'SHIPPED'].includes(existing.status)) {
          if (existing.stockDeducted) {
            for (const oldItem of existing.items) {
              await tx.productVariant.update({
                where: { id: oldItem.variantId },
                data: { stock: { increment: oldItem.quantity } },
              });
              await tx.inventoryTransaction.create({
                data: {
                  productId: oldItem.productId,
                  variantId: oldItem.variantId,
                  orderId: existing.orderNumber,
                  orderSource: existing.orderSource,
                  adminId: adminActor.id,
                  type: 'ADJUSTMENT',
                  quantityChange: oldItem.quantity,
                  reason: `Order edit reverse qty (${existing.orderNumber})`,
                },
              });
            }
          }

          nextSubtotal = 0;
          const rebuiltItems: any[] = [];
          for (const line of body.items) {
            const qty = Math.max(1, parseInt(String(line.quantity || 1), 10));
            const variant = await tx.productVariant.findUnique({
              where: { id: line.variantId },
              include: { product: true },
            });
            if (!variant) throw new Error(`Variant ${line.variantId} not found`);

            if (existing.stockDeducted) {
              const dec = await tx.productVariant.updateMany({
                where: { id: variant.id, stock: { gte: qty } },
                data: { stock: { decrement: qty } },
              });
              if (dec.count === 0) {
                throw new Error(`Insufficient stock for ${variant.product.title} (${variant.sku}).`);
              }
              await tx.inventoryTransaction.create({
                data: {
                  productId: variant.productId,
                  variantId: variant.id,
                  orderId: existing.orderNumber,
                  orderSource: existing.orderSource,
                  adminId: adminActor.id,
                  type: 'ORDER_DEDUCT',
                  quantityChange: -qty,
                  reason: `Order edit apply qty (${existing.orderNumber})`,
                },
              });
            }

            const catalogPrice = roundMoney(variant.product.salePrice || variant.product.regularPrice);
            const unitPrice =
              line.unitPrice !== undefined ? Math.max(0, roundMoney(line.unitPrice)) : catalogPrice;
            const itemDiscount = Math.max(0, roundMoney(line.discountAmount || 0));
            const lineTotal = roundMoney(Math.max(0, unitPrice * qty - itemDiscount));
            const lineTax = roundMoney(lineTotal * (gstPercent / 100));
            nextSubtotal = roundMoney(nextSubtotal + unitPrice * qty);

            rebuiltItems.push({
              orderId: existing.id,
              productId: variant.productId,
              variantId: variant.id,
              productTitle: variant.product.title,
              variantTitle: `${variant.size} / ${variant.colorName}`,
              sku: variant.sku,
              originalUnitPrice: catalogPrice,
              unitPrice,
              discountAmount: itemDiscount,
              taxAmount: lineTax,
              quantity: qty,
              totalPrice: lineTotal,
              priceOverridden: unitPrice !== catalogPrice,
              overrideReason: unitPrice !== catalogPrice ? 'Admin edited order item price' : null,
            });
          }

          await tx.orderItem.deleteMany({ where: { orderId: existing.id } });
          await tx.orderItem.createMany({ data: rebuiltItems });
        }

        nextDiscount = Math.min(nextSubtotal, nextDiscount);
        const taxable = roundMoney(Math.max(0, nextSubtotal - nextDiscount));
        const nextTaxAmount = roundMoney(taxable * (gstPercent / 100));
        const nextTotalAmount = roundMoney(taxable + nextShippingFee);

        // Guard paid orders so edits never silently under-price below already-settled gateway amount
        if (existing.amountPaid > nextTotalAmount + 0.01 && existing.paymentProvider === 'RAZORPAY') {
          throw new Error(
            `Cannot reduce order total below already verified Razorpay paid amount (₹${existing.amountPaid}). Process a refund instead.`
          );
        }

        const saved = await tx.order.update({
          where: { orderNumber },
          data: {
            customerName: body.customerName !== undefined ? body.customerName : undefined,
            phone: body.phone !== undefined ? body.phone : undefined,
            guestEmail: body.guestEmail !== undefined ? body.guestEmail : undefined,
            shippingAddress: body.shippingAddress
              ? JSON.stringify(body.shippingAddress)
              : undefined,
            subtotal: nextSubtotal,
            discount: nextDiscount,
            shippingFee: nextShippingFee,
            taxAmount: nextTaxAmount,
            totalAmount: nextTotalAmount,
            deliveryNotes: body.deliveryNotes !== undefined ? body.deliveryNotes : undefined,
            adminNotes: body.adminNotes !== undefined ? body.adminNotes : undefined,
            trackingNumber: body.trackingNumber !== undefined ? body.trackingNumber : undefined,
            courierName: body.courierName !== undefined ? body.courierName : undefined,
          },
          include: {
            items: true,
            payments: { orderBy: { createdAt: 'desc' } },
            statusHistory: { orderBy: { createdAt: 'desc' } },
          },
        });

        await tx.auditLog.create({
          data: {
            userId: adminActor.id,
            action: 'ORDER_EDITED',
            targetType: 'ORDER',
            targetId: orderNumber,
            details: JSON.stringify({
              updatedBy: adminActor.name,
              newTotal: nextTotalAmount,
            }),
          },
        });

        return saved;
      });

      return NextResponse.json({ success: true, order: updated });
    }

    // Action 3: Transition order status / shipping details
    const updated = await transitionOrderStatus({
      orderNumber,
      toStatus: body.status || '',
      restoreStockOnCancelOrReturn: body.restoreStockOnCancelOrReturn,
      trackingNumber: body.trackingNumber,
      courierName: body.courierName,
      adminNotes: body.adminNotes,
      notes: body.notes,
      adminActor,
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
