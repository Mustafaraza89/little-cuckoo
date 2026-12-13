import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { roundMoney } from '@/lib/order-service';

export const dynamic = 'force-dynamic';

const CHANNELS = ['WEBSITE', 'WHATSAPP', 'PHONE_CALL', 'WALK_IN', 'MANUAL_ADMIN'] as const;

export async function GET(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const preset = searchParams.get('preset') || '30d';
    const fromParam = searchParams.get('from');
    const toParam = searchParams.get('to');
    const orderSource = searchParams.get('orderSource');
    const paymentMethod = searchParams.get('paymentMethod');
    const paymentStatus = searchParams.get('paymentStatus');
    const status = searchParams.get('status');

    const now = new Date();
    let dateFilter: { gte?: Date; lte?: Date } | undefined;

    if (preset === 'today') {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      dateFilter = { gte: start, lte: now };
    } else if (preset === 'yesterday') {
      const start = new Date(now);
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setHours(23, 59, 59, 999);
      dateFilter = { gte: start, lte: end };
    } else if (preset === '7d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 7);
      dateFilter = { gte: start, lte: now };
    } else if (preset === '30d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 30);
      dateFilter = { gte: start, lte: now };
    } else if (preset === 'this_month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      dateFilter = { gte: start, lte: now };
    } else if (preset === 'custom' && (fromParam || toParam)) {
      dateFilter = {};
      if (fromParam) dateFilter.gte = new Date(fromParam);
      if (toParam) {
        const end = new Date(toParam);
        end.setHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
    }

    const where: any = {};
    if (dateFilter) where.createdAt = dateFilter;
    if (orderSource && orderSource !== 'ALL') where.orderSource = orderSource;
    if (paymentMethod && paymentMethod !== 'ALL') where.paymentMethod = paymentMethod;
    if (paymentStatus && paymentStatus !== 'ALL') where.paymentStatus = paymentStatus;
    if (status && status !== 'ALL') where.status = status;

    const [orders, lowStockVariants] = await Promise.all([
      prisma.order.findMany({
        where,
        include: { items: true, payments: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.productVariant.findMany({
        where: { stock: { lte: 10 } },
        include: { product: { select: { title: true, sku: true } } },
        orderBy: { stock: 'asc' },
        take: 15,
      }),
    ]);

    const confirmedSet = new Set([
      'CONFIRMED',
      'PROCESSING',
      'PACKED',
      'SHIPPED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
    ]);
    const pendingSet = new Set([
      'DRAFT',
      'PENDING',
      'PENDING_CONFIRMATION',
      'REQUEST_CREATED',
      'AWAITING_CONFIRMATION',
      'AWAITING_PAYMENT',
    ]);

    let grossOrderValue = 0;
    let netSales = 0;
    let paymentsReceived = 0;
    let refundsTotal = 0;
    let outstandingPayments = 0;
    let intrastateTaxable = 0;
    let intrastateTax = 0;
    let interstateTaxable = 0;
    let interstateTax = 0;
    let confirmedCount = 0;
    let pendingCount = 0;
    let cancelledCount = 0;

    const channelMap: Record<
      string,
      { source: string; orders: number; netSales: number; paid: number; outstanding: number }
    > = {};
    for (const ch of CHANNELS) {
      channelMap[ch] = { source: ch, orders: 0, netSales: 0, paid: 0, outstanding: 0 };
    }

    const topProductMap: Record<
      string,
      { productId: string; title: string; sku: string; qty: number; revenue: number }
    > = {};

    for (const o of orders) {
      if (confirmedSet.has(o.status)) confirmedCount += 1;
      if (pendingSet.has(o.status)) pendingCount += 1;
      if (o.status === 'CANCELLED') cancelledCount += 1;

      if (o.status !== 'DRAFT') {
        grossOrderValue = roundMoney(grossOrderValue + o.totalAmount);
      }

      const isActiveSale = !['CANCELLED', 'RETURNED', 'DRAFT'].includes(o.status);
      const src = channelMap[o.orderSource] ? o.orderSource : 'MANUAL_ADMIN';
      channelMap[src].orders += 1;

      if (isActiveSale) {
        netSales = roundMoney(netSales + o.totalAmount);
        paymentsReceived = roundMoney(paymentsReceived + o.amountPaid);
        const bal = Math.max(0, roundMoney(o.totalAmount - o.amountPaid));
        outstandingPayments = roundMoney(outstandingPayments + bal);

        channelMap[src].netSales = roundMoney(channelMap[src].netSales + o.totalAmount);
        channelMap[src].paid = roundMoney(channelMap[src].paid + o.amountPaid);
        channelMap[src].outstanding = roundMoney(channelMap[src].outstanding + bal);

        let isGujarat = true;
        try {
          const addr = JSON.parse(o.shippingAddress || '{}');
          if (addr.state && String(addr.state).toLowerCase() !== 'gujarat') {
            isGujarat = false;
          }
        } catch {
          isGujarat = true;
        }
        const taxableVal = Math.max(0, roundMoney(o.totalAmount - o.shippingFee));
        if (isGujarat) {
          intrastateTaxable = roundMoney(intrastateTaxable + taxableVal);
          intrastateTax = roundMoney(intrastateTax + o.taxAmount);
        } else {
          interstateTaxable = roundMoney(interstateTaxable + taxableVal);
          interstateTax = roundMoney(interstateTax + o.taxAmount);
        }

        for (const item of o.items) {
          if (!topProductMap[item.productId]) {
            topProductMap[item.productId] = {
              productId: item.productId,
              title: item.productTitle,
              sku: item.sku,
              qty: 0,
              revenue: 0,
            };
          }
          topProductMap[item.productId].qty += item.quantity;
          topProductMap[item.productId].revenue = roundMoney(
            topProductMap[item.productId].revenue + item.totalPrice
          );
        }
      }

      refundsTotal = roundMoney(refundsTotal + (o.amountRefunded || 0));
    }

    const topSellingProducts = Object.values(topProductMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    return NextResponse.json({
      success: true,
      summary: {
        totalOrders: orders.length,
        confirmedOrders: confirmedCount,
        pendingOrders: pendingCount,
        cancelledOrders: cancelledCount,
        grossOrderValue,
        netSales,
        paymentsReceived,
        refundsTotal,
        outstandingPayments,
      },
      gst: {
        intrastateTaxable,
        cgst: roundMoney(intrastateTax / 2),
        sgst: roundMoney(intrastateTax / 2),
        interstateTaxable,
        igst: interstateTax,
        totalTax: roundMoney(intrastateTax + interstateTax),
      },
      channelBreakdown: Object.values(channelMap),
      topSellingProducts,
      lowStockVariants,
      orders: orders.slice(0, 200).map((o) => ({
        orderNumber: o.orderNumber,
        invoiceNumber: o.invoiceNumber,
        createdAt: o.createdAt,
        orderSource: o.orderSource,
        customerName: o.customerName,
        phone: o.phone,
        status: o.status,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        subtotal: o.subtotal,
        discount: o.discount,
        shippingFee: o.shippingFee,
        taxAmount: o.taxAmount,
        totalAmount: o.totalAmount,
        amountPaid: o.amountPaid,
        amountRefunded: o.amountRefunded,
      })),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
