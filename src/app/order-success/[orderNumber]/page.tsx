import React from 'react';
import { prisma } from '@/lib/prisma';
import { BRAND } from '@/lib/constants';
import OrderSuccessClient from '@/components/order/OrderSuccessClient';

export const revalidate = 0;

interface OrderSuccessPageProps {
  params: {
    orderNumber: string;
  };
}

export default async function OrderSuccessPage({ params }: OrderSuccessPageProps) {
  const { orderNumber } = params;

  let order: any = null;
  try {
    order = await prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true },
    });
  } catch {
    order = null;
  }

  return (
    <OrderSuccessClient
      initialOrder={order}
      orderNumber={orderNumber}
      brand={{
        name: BRAND.name,
        tagline: BRAND.tagline,
        legalName: BRAND.legalName,
        gstin: BRAND.gstin,
        udyam: BRAND.udyam,
        phone: BRAND.phone,
        email: BRAND.email,
        addressLine: `${BRAND.address.line1}, ${BRAND.address.road}, ${BRAND.address.city} ${BRAND.address.pincode}`,
      }}
    />
  );
}
