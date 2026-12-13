import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getRazorpayConfigStatus, verifyRazorpayCheckoutSignature } from '@/lib/razorpay';
import { derivePaymentStatus, roundMoney } from '@/lib/order-service';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature, orderNumber } = await req.json();

    const rzpStatus = getRazorpayConfigStatus();
    if (!rzpStatus.enabled) {
      return NextResponse.json(
        {
          success: false,
          code: 'RAZORPAY_DISABLED',
          error: 'Razorpay verification is disabled until credentials and activation are configured.',
        },
        { status: 503 }
      );
    }

    if (!orderNumber || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { success: false, error: 'Order reference and Razorpay payment signature fields are required.' },
        { status: 400 }
      );
    }

    const verified = verifyRazorpayCheckoutSignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!verified) {
      return NextResponse.json(
        { success: false, error: 'Invalid Razorpay payment signature.' },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { orderNumber },
        include: { items: true, payments: true },
      });

      if (!order) {
        throw new Error('ORDER_NOT_FOUND');
      }

      if (order.razorpayOrderId && order.razorpayOrderId !== razorpayOrderId) {
        throw new Error('ORDER_MISMATCH');
      }

      const existingPayment = order.payments.find(
        (p) => p.gatewayPaymentId === razorpayPaymentId
      );
      if (existingPayment) {
        return order;
      }

      const paidNow = Math.max(0, roundMoney(order.totalAmount - order.amountPaid));
      await tx.orderPayment.create({
        data: {
          orderId: order.id,
          amount: paidNow > 0 ? paidNow : order.totalAmount,
          currency: 'INR',
          paymentMethod: 'RAZORPAY',
          provider: 'RAZORPAY',
          status: 'PAID',
          isGatewayVerified: true,
          transactionRef: razorpayPaymentId,
          gatewayOrderId: razorpayOrderId,
          gatewayPaymentId: razorpayPaymentId,
          notes: 'Verified via Razorpay checkout HMAC-SHA256 signature',
          paidAt: new Date(),
        },
      });

      if (!order.stockDeducted) {
        for (const item of order.items) {
          const dec = await tx.productVariant.updateMany({
            where: {
              id: item.variantId,
              stock: { gte: item.quantity },
            },
            data: { stock: { decrement: item.quantity } },
          });

          if (dec.count === 0) {
            throw new Error(`INSUFFICIENT_STOCK:${item.productTitle}`);
          }

          await tx.inventoryTransaction.create({
            data: {
              productId: item.productId,
              variantId: item.variantId,
              orderId: order.orderNumber,
              orderSource: order.orderSource,
              type: 'ORDER_DEDUCT',
              quantityChange: -item.quantity,
              reason: 'RAZORPAY_PAYMENT_VERIFIED',
              notes: `Razorpay payment verified for order ${order.orderNumber}`,
            },
          });
        }
      }

      const newAmountPaid = roundMoney(order.amountPaid + (paidNow > 0 ? paidNow : order.totalAmount));
      const newPayStatus = derivePaymentStatus(order.totalAmount, newAmountPaid, order.amountRefunded);
      const nextStatus =
        ['DRAFT', 'PENDING', 'PENDING_CONFIRMATION', 'AWAITING_PAYMENT', 'REQUEST_CREATED'].includes(order.status)
          ? 'CONFIRMED'
          : order.status;

      if (nextStatus !== order.status) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus: nextStatus,
            changedByName: 'Razorpay Gateway',
            notes: `Payment verified via Razorpay (${razorpayPaymentId})`,
          },
        });
      }

      return tx.order.update({
        where: { id: order.id },
        data: {
          amountPaid: newAmountPaid,
          paymentStatus: newPayStatus,
          paymentProvider: 'RAZORPAY',
          paymentVerifiedAt: new Date(),
          razorpayOrderId,
          razorpayPaymentId,
          status: nextStatus,
          stockDeducted: true,
        },
      });
    });

    return NextResponse.json({
      success: true,
      verified: true,
      order: {
        orderNumber: updated.orderNumber,
        status: updated.status,
        paymentStatus: updated.paymentStatus,
        amountPaid: updated.amountPaid,
        totalAmount: updated.totalAmount,
      },
    });
  } catch (error: any) {
    if (error.message === 'ORDER_NOT_FOUND') {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }
    if (error.message === 'ORDER_MISMATCH') {
      return NextResponse.json({ success: false, error: 'Razorpay order mismatch' }, { status: 400 });
    }
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
