import React from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import OrdersManagerClient from '@/components/admin/OrdersManagerClient';

export const revalidate = 0;

export default async function AdminOrdersPage() {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      items: true,
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal-700">Unified Orders &amp; Shipments</h1>
          <p className="text-xs text-cocoa-500 mt-1">
            Centralized management across Website, WhatsApp, Phone Call, Walk-in Shop, and Manual Admin channels.
          </p>
        </div>

        <Link
          href="/admin/orders/create"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-strawberry-400 hover:bg-strawberry-500 text-white text-xs font-bold shadow-pill transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>+ Create Order</span>
        </Link>
      </div>

      <OrdersManagerClient initialOrders={orders} />
    </div>
  );
}
