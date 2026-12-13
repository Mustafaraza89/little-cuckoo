import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyRazorpayWebhookSignature } from '@/lib/razorpay';
import { derivePaymentStatus, roundMoney } from '@/lib/order-service';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature') || '';
    const eventIdHeader = req.headers.get('x-razorpay-event-id') || '';

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { success: false, error: 'Invalid or unconfigured Razorpay webhook signature' },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody);
    const eventType: string = payload.event || 'unknown';
    const paymentEntity = payload?.payload?.payment?.entity;
    const refundEntity = payload?.payload?.refund?.entity;
    const orderEntity = payload?.payload?.order?.entity;

    const rzpOrderId = paymentEntity?.order_id || orderEntity?.id || null;
    const rzpPaymentId = paymentEntity?.id || refundEntity?.payment_id || null;
    const amountInPaise = Number(paymentEntity?.amount || refundEntity?.amount || 0) || null;
    const eventKey =
      eventIdHeader ||
      `${eventType}:${rzpPaymentId || rzpOrderId || payload.created_at || Date.now()}`;

    const existingLog = await prisma.paymentWebhookEvent.findUnique({
      where: { eventId: eventKey },
    });
    if (existingLog?.processed) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const orderNumberNote = paymentEntity?.notes?.orderNumber || orderEntity?.notes?.orderNumber;
    const targetOrder = rzpOrderId
      ? await prisma.order.findFirst({
          where: {
            OR: [
              { razorpayOrderId: rzpOrderId },
              ...(orderNumberNote ? [{ orderNumber: String(orderNumberNote) }] : []),
            ],
          },
          include: { items: true, payments: true },
        })
      : orderNumberNote
      ? await prisma.order.findUnique({
          where: { orderNumber: String(orderNumberNote) },
          include: { items: true, payments: true },
        })
      : null;

    const webhookRecord =
      existingLog ||
      (await prisma.paymentWebhookEvent.create({
        data: {
          provider: 'RAZORPAY',
          eventId: eventKey,
          eventType,
          orderNumber: targetOrder?.orderNumber || (orderNumberNote ? String(orderNumberNote) : null),
          paymentId: rzpPaymentId,
          amountInPaise,
          payload: JSON.stringify({
            event: eventType,
            order_id: rzpOrderId,
            payment_id: rzpPaymentId,
            status: paymentEntity?.status || refundEntity?.status || orderEntity?.status,
            amount_paise: amountInPaise,
            currency: paymentEntity?.currency || 'INR',
          }),
          processed: false,
        },
      }));

    if (!targetOrder) {
      await prisma.paymentWebhookEvent.update({
        where: { id: webhookRecord.id },
        data: { processed: true },
      });
      return NextResponse.json({ received: true, unmatched: true });
    }

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const amountInRupees = roundMoney((paymentEntity?.amount || 0) / 100);
      const currency = paymentEntity?.currency || 'INR';

      if (currency !== 'INR') {
        throw new Error(`Currency mismatch: ${currency}`);
      }

      const alreadyRecorded = targetOrder.payments.some(
        (p) => p.gatewayPaymentId === rzpPaymentId && p.status === 'PAID'
      );

      if (!alreadyRecorded && rzpPaymentId) {
        await prisma.$transaction(async (tx) => {
          await tx.orderPayment.create({
            data: {
              orderId: targetOrder.id,
              amount: amountInRupees,
              currency,
              paymentMethod: paymentEntity?.method
                ? `RAZORPAY_${String(paymentEntity.method).toUpperCase()}`
                : 'RAZORPAY',
              provider: 'RAZORPAY',
              status: 'PAID',
              isGatewayVerified: true,
              transactionRef: rzpPaymentId,
              gatewayOrderId: rzpOrderId,
              gatewayPaymentId: rzpPaymentId,
              notes: `Webhook ${eventType}`,
              paidAt: new Date(),
            },
          });

          if (!targetOrder.stockDeducted) {
            for (const item of targetOrder.items) {
              const dec = await tx.productVariant.updateMany({
                where: { id: item.variantId, stock: { gte: item.quantity } },
                data: { stock: { decrement: item.quantity } },
              });
              if (dec.count > 0) {
                await tx.inventoryTransaction.create({
                  data: {
                    productId: item.productId,
                    variantId: item.variantId,
                    orderId: targetOrder.orderNumber,
                    orderSource: targetOrder.orderSource,
                    type: 'ORDER_DEDUCT',
                    quantityChange: -item.quantity,
                    reason: 'RAZORPAY_WEBHOOK_CAPTURE',
                    notes: `Webhook captured payment for ${targetOrder.orderNumber}`,
                  },
                });
              }
            }
          }

          const newPaid = roundMoney(targetOrder.amountPaid + amountInRupees);
          const nextPayStatus = derivePaymentStatus(
            targetOrder.totalAmount,
            newPaid,
            targetOrder.amountRefunded
          );
          const nextOrderStatus = [
            'DRAFT',
            'PENDING',
            'PENDING_CONFIRMATION',
            'AWAITING_PAYMENT',
            'REQUEST_CREATED',
            'AWAITING_CONFIRMATION',
          ].includes(targetOrder.status)
            ? 'CONFIRMED'
            : targetOrder.status;

          if (nextOrderStatus !== targetOrder.status) {
            await tx.orderStatusHistory.create({
              data: {
                orderId: targetOrder.id,
                fromStatus: targetOrder.status,
                toStatus: nextOrderStatus,
                changedByName: 'Razorpay Webhook',
                notes: `Razorpay webhook ${eventType} verified`,
              },
            });
          }

          await tx.order.update({
            where: { id: targetOrder.id },
            data: {
              amountPaid: newPaid,
              paymentStatus: nextPayStatus,
              paymentProvider: 'RAZORPAY',
              paymentVerifiedAt: new Date(),
              razorpayOrderId: rzpOrderId || targetOrder.razorpayOrderId,
              razorpayPaymentId: rzpPaymentId,
              status: nextOrderStatus,
              stockDeducted: true,
            },
          });
        });
      }
    } else if (eventType === 'payment.failed') {
      if (targetOrder.paymentStatus !== 'PAID') {
        await prisma.order.update({
          where: { id: targetOrder.id },
          data: {
            paymentStatus: 'FAILED',
          },
        });
      }
    } else if (eventType === 'refund.processed' && refundEntity) {
      const refundedRupees = roundMoney((refundEntity.amount || 0) / 100);
      const totalRefunded = roundMoney(targetOrder.amountRefunded + refundedRupees);
      const payStatus = derivePaymentStatus(
        targetOrder.totalAmount,
        targetOrder.amountPaid,
        totalRefunded
      );
      await prisma.order.update({
        where: { id: targetOrder.id },
        data: {
          amountRefunded: totalRefunded,
          paymentStatus: payStatus,
        },
      });
    }
    // Note: payment.authorized without capture is logged safely and does NOT mark the order PAID.

    await prisma.paymentWebhookEvent.update({
      where: { id: webhookRecord.id },
      data: { processed: true },
    });

    return NextResponse.json({ received: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
