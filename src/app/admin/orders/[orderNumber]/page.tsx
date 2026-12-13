import React from 'react';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getRazorpayConfigStatus } from '@/lib/razorpay';
import { BRAND } from '@/lib/constants';
import OrderDetailAdminClient from '@/components/admin/OrderDetailAdminClient';

export const revalidate = 0;

export default async function AdminOrderDetailPage({
  params,
}: {
  params: { orderNumber: string };
}) {
  const order = await prisma.order.findFirst({
    where: {
      OR: [{ orderNumber: params.orderNumber }, { id: params.orderNumber }],
    },
    include: {
      items: true,
      payments: { orderBy: { createdAt: 'desc' } },
      statusHistory: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!order) {
    notFound();
  }

  const rzp = getRazorpayConfigStatus();

  return (
    <OrderDetailAdminClient
      initialOrder={order}
      razorpayEnabled={rzp.enabled}
      businessName={BRAND.name}
    />
  );
}
