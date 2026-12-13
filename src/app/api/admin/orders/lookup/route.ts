import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'both'; // customer | product | both
    const q = (searchParams.get('q') || '').trim();

    let customers: any[] = [];
    let products: any[] = [];

    if (type === 'customer' || type === 'both') {
      customers = await prisma.user.findMany({
        where: {
          role: 'CUSTOMER',
          ...(q
            ? {
                OR: [
                  { name: { contains: q } },
                  { phone: { contains: q } },
                  { email: { contains: q } },
                  { id: { contains: q } },
                ],
              }
            : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          alternatePhone: true,
          customerType: true,
          notes: true,
          addresses: {
            orderBy: { isDefault: 'desc' },
          },
          orders: {
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: {
              orderNumber: true,
              totalAmount: true,
              status: true,
              orderSource: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      });
    }

    if (type === 'product' || type === 'both') {
      products = await prisma.product.findMany({
        where: q
          ? {
              OR: [
                { title: { contains: q } },
                { sku: { contains: q } },
                { category: { name: { contains: q } } },
                { variants: { some: { sku: { contains: q } } } },
              ],
            }
          : {},
        include: {
          category: { select: { name: true } },
          images: { orderBy: { sortOrder: 'asc' }, take: 1 },
          variants: {
            orderBy: [{ size: 'asc' }, { colorName: 'asc' }],
          },
        },
        orderBy: { updatedAt: 'desc' },
        take: 25,
      });
    }

    return NextResponse.json({ success: true, customers, products });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
