import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUserFromRequest } from '@/lib/auth';
import { BRAND } from '@/lib/constants';
import { getStoreSettings } from '@/lib/site-config';
import { createUnifiedOrder, roundMoney } from '@/lib/order-service';
import {
  buildCartWhatsAppMessage,
  buildProductWhatsAppMessage,
  buildWhatsAppClickToChatUrl,
} from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    const body = await req.json();
    const {
      items,
      productUrl,
      couponCode,
      customerName,
      phone,
      sourceMode = 'CART', // PRODUCT | CART
    } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ success: false, error: 'No items selected for WhatsApp order' }, { status: 400 });
    }

    const settings = await getStoreSettings();
    if (!settings.whatsapp.enableOrdering) {
      return NextResponse.json(
        { success: false, error: 'WhatsApp ordering is currently disabled by store settings.' },
        { status: 403 }
      );
    }

    // Re-validate published product visibility & stock before opening click-to-chat
    let computedSubtotal = 0;
    const validatedItems: any[] = [];
    for (const item of items) {
      const qty = Math.max(1, parseInt(String(item.quantity || 1), 10));
      const variant = await prisma.productVariant.findUnique({
        where: { id: item.variantId },
        include: { product: true },
      });

      if (!variant || variant.product.status !== 'PUBLISHED') {
        return NextResponse.json(
          { success: false, error: `Selected item (${item.sku || item.variantId}) is unavailable.` },
          { status: 400 }
        );
      }

      if (variant.stock < qty) {
        return NextResponse.json(
          {
            success: false,
            error: `Only ${variant.stock} unit(s) left in stock for ${variant.product.title} (${variant.size}).`,
          },
          { status: 400 }
        );
      }

      const unitPrice = roundMoney(variant.product.salePrice || variant.product.regularPrice);
      computedSubtotal += roundMoney(unitPrice * qty);
      validatedItems.push({ variant, unitPrice, quantity: qty });
    }

    // Create unified pending WhatsApp order request (zero stock deduction until Admin confirms!)
    const createdRequest = await createUnifiedOrder({
      orderSource: 'WHATSAPP',
      fulfillmentType: 'COURIER_SHIPPING',
      actionMode: 'CREATE',
      customerId: user?.userId || null,
      customer: {
        name: customerName || user?.name || 'WhatsApp Guest Shopper',
        phone: phone || 'WhatsApp Inquiry',
        email: user?.email || null,
      },
      shippingAddress: {
        fullName: customerName || user?.name || 'WhatsApp Guest Shopper',
        phone: phone || 'WhatsApp Inquiry',
        street: 'Address to be confirmed via WhatsApp',
        city: settings.brand.city,
        state: settings.brand.state,
        postalCode: settings.brand.pincode,
      },
      items: items.map((i: any) => ({
        variantId: i.variantId,
        quantity: Math.max(1, parseInt(String(i.quantity || 1), 10)),
      })),
      couponCode: couponCode || null,
      payment: { method: 'WHATSAPP' },
    });

    // Build dynamic WhatsApp click-to-chat message using verified order numbers & configured template
    let whatsappText = '';
    if (sourceMode === 'PRODUCT' && validatedItems.length === 1) {
      const vItem = validatedItems[0];
      whatsappText = buildProductWhatsAppMessage({
        template: settings.whatsapp.productMessageTemplate,
        productName: vItem.variant.product.title,
        sku: vItem.variant.sku,
        size: vItem.variant.size,
        color: vItem.variant.colorName,
        quantity: vItem.quantity,
        price: vItem.unitPrice,
        productUrl: productUrl || '',
      });
    } else {
      whatsappText = buildCartWhatsAppMessage({
        template: settings.whatsapp.cartMessageTemplate,
        orderRef: createdRequest.orderNumber,
        items: validatedItems.map((vi) => ({
          title: vi.variant.product.title,
          sku: vi.variant.sku,
          size: vi.variant.size,
          colorName: vi.variant.colorName,
          quantity: vi.quantity,
          price: vi.unitPrice,
        })),
        subtotal: createdRequest.subtotal,
        discount: createdRequest.discount,
        shippingFee: createdRequest.shippingFee,
        taxAmount: createdRequest.taxAmount,
        total: createdRequest.totalAmount,
      });
    }

    const updatedOrder = await prisma.order.update({
      where: { id: createdRequest.id },
      data: { whatsappMessage: whatsappText },
      include: { items: true },
    });

    const whatsappUrl = buildWhatsAppClickToChatUrl(
      settings.whatsapp.countryCode,
      settings.whatsapp.businessPhone,
      whatsappText
    );

    return NextResponse.json({
      success: true,
      orderNumber: createdRequest.orderNumber,
      order: updatedOrder,
      whatsappUrl,
      message: 'WhatsApp order request created without reserving stock.',
    });
  } catch (error: any) {
    console.error('WhatsApp order request error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
