import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUserFromRequest } from '@/lib/auth';
import { generateInvoiceNumber } from '@/lib/utils';
import { BRAND } from '@/lib/constants';
import { getStoreSettings } from '@/lib/site-config';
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
      return NextResponse.json({ success: false, error: 'WhatsApp ordering is currently disabled by store settings.' }, { status: 403 });
    }

    // Re-validate product variants and stock availability on server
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

      const unitPrice = variant.product.salePrice || variant.product.regularPrice;
      const lineTotal = unitPrice * qty;
      computedSubtotal += lineTotal;

      validatedItems.push({
        variant,
        unitPrice,
        quantity: qty,
        lineTotal,
      });
    }

    // Discount & Shipping calculation
    let computedDiscount = 0;
    if (couponCode) {
      const code = String(couponCode).trim().toUpperCase();
      const coupon = await prisma.coupon.findUnique({ where: { code } });
      if (coupon && coupon.isActive) {
        if (coupon.discountType === 'PERCENTAGE') {
          computedDiscount = Math.round(computedSubtotal * (coupon.discountValue / 100));
          if (coupon.maxDiscount && computedDiscount > coupon.maxDiscount) {
            computedDiscount = coupon.maxDiscount;
          }
        } else {
          computedDiscount = coupon.discountValue;
        }
      }
    }

    const freeThresh = settings.shippingTax.freeShippingThreshold || BRAND.freeShippingThreshold;
    const stdFee = settings.shippingTax.standardShippingFee ?? BRAND.standardShippingFee;
    const shippingFee = computedSubtotal >= freeThresh ? 0 : stdFee;
    const taxableAmount = Math.max(0, computedSubtotal - computedDiscount);
    const gstRate = (settings.shippingTax.defaultGstPercent || 5) / 100;
    const taxAmount = Math.round(taxableAmount * gstRate * 100) / 100;
    const totalAmount = taxableAmount + shippingFee;

    const orderNumber = `LC-WA-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
    const invoiceNumber = generateInvoiceNumber(orderNumber);

    // Build dynamic WhatsApp message using configured template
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
        orderRef: orderNumber,
        items: validatedItems.map((vi) => ({
          title: vi.variant.product.title,
          sku: vi.variant.sku,
          size: vi.variant.size,
          colorName: vi.variant.colorName,
          quantity: vi.quantity,
          price: vi.unitPrice,
        })),
        subtotal: computedSubtotal,
        discount: computedDiscount,
        shippingFee,
        taxAmount,
        total: totalAmount,
      });
    }

    // Create NON-CONFIRMED WhatsApp order request. IMPORTANT: Do NOT deduct stock until Admin confirms!
    const createdRequest = await prisma.order.create({
      data: {
        orderNumber,
        invoiceNumber,
        userId: user?.userId || null,
        guestEmail: user?.email || null,
        customerName: customerName || user?.name || 'WhatsApp Guest Shopper',
        phone: phone || 'WhatsApp Inquiry',
        shippingAddress: JSON.stringify({ note: 'Address to be confirmed via WhatsApp' }),
        subtotal: computedSubtotal,
        discount: computedDiscount,
        shippingFee,
        taxAmount,
        totalAmount,
        couponCode: couponCode || null,
        status: 'REQUEST_CREATED',
        orderSource: 'WHATSAPP',
        paymentMethod: 'WHATSAPP',
        paymentStatus: 'PENDING',
        whatsappMessage: whatsappText,
        items: {
          create: validatedItems.map((vi) => ({
            productId: vi.variant.productId,
            variantId: vi.variant.id,
            productTitle: vi.variant.product.title,
            variantTitle: `${vi.variant.size} / ${vi.variant.colorName}`,
            sku: vi.variant.sku,
            unitPrice: vi.unitPrice,
            quantity: vi.quantity,
            totalPrice: vi.lineTotal,
          })),
        },
      },
    });

    const whatsappUrl = buildWhatsAppClickToChatUrl(
      settings.whatsapp.countryCode,
      settings.whatsapp.businessPhone,
      whatsappText
    );

    return NextResponse.json({
      success: true,
      orderNumber: createdRequest.orderNumber,
      whatsappUrl,
      message: 'WhatsApp order request created without reserving stock.',
    });
  } catch (error: any) {
    console.error('WhatsApp order request error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
