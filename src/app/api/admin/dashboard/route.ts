import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';
import { roundMoney } from '@/lib/order-service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const [
      totalProducts,
      totalCustomers,
      allOrders,
      lowStockVariants,
      recentOrders,
      categories,
    ] = await Promise.all([
      prisma.product.count({ where: { status: 'PUBLISHED' } }),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.order.findMany({
        select: {
          totalAmount: true,
          amountPaid: true,
          amountRefunded: true,
          orderSource: true,
          status: true,
          paymentStatus: true,
          createdAt: true,
        },
      }),
      prisma.productVariant.findMany({
        where: { stock: { lte: 10 } },
        include: { product: true },
        orderBy: { stock: 'asc' },
        take: 10,
      }),
      prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { items: true },
      }),
      prisma.category.findMany({
        include: {
          _count: { select: { products: true } },
        },
      }),
    ]);

    const pendingStatuses = new Set([
      'DRAFT',
      'PENDING',
      'PENDING_CONFIRMATION',
      'REQUEST_CREATED',
      'AWAITING_CONFIRMATION',
      'AWAITING_PAYMENT',
    ]);
    const excludedStatuses = new Set(['CANCELLED', 'RETURNED', 'DRAFT']);

    let netSales = 0;
    let paymentsReceived = 0;
    let outstandingBalance = 0;
    let refundsTotal = 0;
    let pendingOrders = 0;
    let processingOrders = 0;
    let deliveredOrders = 0;

    const channelBreakdown: Record<string, { count: number; sales: number }> = {
      WEBSITE: { count: 0, sales: 0 },
      WHATSAPP: { count: 0, sales: 0 },
      PHONE_CALL: { count: 0, sales: 0 },
      WALK_IN: { count: 0, sales: 0 },
      MANUAL_ADMIN: { count: 0, sales: 0 },
    };

    const salesByDate: Record<string, number> = {};

    for (const o of allOrders) {
      if (pendingStatuses.has(o.status)) pendingOrders += 1;
      if (o.status === 'PROCESSING') processingOrders += 1;
      if (o.status === 'DELIVERED') deliveredOrders += 1;
      refundsTotal = roundMoney(refundsTotal + (o.amountRefunded || 0));

      const ch = channelBreakdown[o.orderSource] ? o.orderSource : 'MANUAL_ADMIN';
      channelBreakdown[ch].count += 1;

      if (!excludedStatuses.has(o.status)) {
        netSales = roundMoney(netSales + o.totalAmount);
        paymentsReceived = roundMoney(paymentsReceived + o.amountPaid);
        outstandingBalance = roundMoney(outstandingBalance + Math.max(0, o.totalAmount - o.amountPaid));
        channelBreakdown[ch].sales = roundMoney(channelBreakdown[ch].sales + o.totalAmount);

        const dateKey = o.createdAt.toISOString().split('T')[0];
        salesByDate[dateKey] = roundMoney((salesByDate[dateKey] || 0) + o.totalAmount);
      }
    }

    return NextResponse.json({
      success: true,
      stats: {
        totalRevenue: netSales,
        paymentsReceived,
        outstandingBalance,
        refundsTotal,
        totalOrders: allOrders.length,
        totalCustomers,
        totalProducts,
        pendingOrders,
        processingOrders,
        deliveredOrders,
        lowStockCount: lowStockVariants.length,
      },
      channelBreakdown,
      lowStockVariants,
      recentOrders,
      categories,
      salesByDate,
    });
  } catch (error: any) {
    console.error('Admin dashboard error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
