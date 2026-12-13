import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Admin access required' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const orderSource = searchParams.get('orderSource');
    const paymentStatus = searchParams.get('paymentStatus');
    const fulfillmentType = searchParams.get('fulfillmentType');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const search = (searchParams.get('search') || '').trim();

    const where: any = {};

    if (status && status !== 'ALL') {
      if (status === 'RETURNS') {
        where.status = { in: ['RETURN_REQUESTED', 'RETURNED'] };
      } else if (status === 'PENDING') {
        where.status = {
          in: ['PENDING', 'PENDING_CONFIRMATION', 'REQUEST_CREATED', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT'],
        };
      } else {
        where.status = status;
      }
    }

    if (orderSource && orderSource !== 'ALL') {
      where.orderSource = orderSource;
    }

    if (paymentStatus && paymentStatus !== 'ALL') {
      where.paymentStatus = paymentStatus;
    }

    if (fulfillmentType && fulfillmentType !== 'ALL') {
      where.fulfillmentType = fulfillmentType;
    }

    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) {
        const endDate = new Date(to);
        endDate.setHours(23, 59, 59, 999);
        where.createdAt.lte = endDate;
      }
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search } },
        { invoiceNumber: { contains: search } },
        { customerName: { contains: search } },
        { phone: { contains: search } },
        { guestEmail: { contains: search } },
      ];
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
    });

    return NextResponse.json({ success: true, orders });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
