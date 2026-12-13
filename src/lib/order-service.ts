import { prisma } from '@/lib/prisma';
import { BRAND } from '@/lib/constants';
import { getStoreSettings } from '@/lib/site-config';
import { generateInvoiceNumber, generateOrderNumber } from '@/lib/utils';

export type OrderSource = 'WEBSITE' | 'WHATSAPP' | 'PHONE_CALL' | 'WALK_IN' | 'MANUAL_ADMIN';
export type FulfillmentType =
  | 'HOME_DELIVERY'
  | 'STORE_PICKUP'
  | 'LOCAL_DELIVERY'
  | 'COURIER_SHIPPING'
  | 'WALK_IN_IMMEDIATE';

export type OrderStatus =
  | 'DRAFT'
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'PACKED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURN_REQUESTED'
  | 'RETURNED';

export type OrderPaymentStatus =
  | 'UNPAID'
  | 'PAYMENT_PENDING'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'FAILED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export interface UnifiedOrderLineInput {
  variantId: string;
  quantity: number;
  overrideUnitPrice?: number;
  itemDiscountAmount?: number;
  overrideReason?: string;
}

export interface UnifiedOrderInput {
  orderSource: OrderSource;
  fulfillmentType?: FulfillmentType;
  actionMode?: 'DRAFT' | 'CREATE' | 'CONFIRM' | 'FULFILL';
  customerId?: string | null;
  customer: {
    name: string;
    phone: string;
    alternatePhone?: string | null;
    email?: string | null;
    notes?: string | null;
  };
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    street?: string;
    apartment?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  } | null;
  billingAddress?: any;
  items: UnifiedOrderLineInput[];
  couponCode?: string | null;
  orderDiscountType?: 'NONE' | 'PERCENTAGE' | 'FIXED';
  orderDiscountValue?: number;
  shippingOverride?: number | null;
  shippingWaived?: boolean;
  courierName?: string | null;
  trackingNumber?: string | null;
  estimatedDelivery?: string | null;
  deliveryNotes?: string | null;
  adminNotes?: string | null;
  priceOverrideNote?: string | null;
  whatsappMessage?: string | null;
  payment?: {
    method:
      | 'CASH'
      | 'COD'
      | 'MANUAL_UPI'
      | 'BANK_TRANSFER'
      | 'SHOP_CARD'
      | 'RAZORPAY'
      | 'RAZORPAY_LINK'
      | 'WHATSAPP'
      | 'TEMPORARY_PENDING';
    amountReceived?: number;
    transactionRef?: string;
    notes?: string;
    receivedBy?: string;
    paidAt?: string;
  };
  adminActor?: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  PENDING_CONFIRMATION: ['CONFIRMED', 'PROCESSING', 'CANCELLED'],
  REQUEST_CREATED: ['PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'], // Legacy compatibility
  AWAITING_CONFIRMATION: ['PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  AWAITING_PAYMENT: ['PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
  PROCESSING: ['PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'RETURN_REQUESTED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'RETURN_REQUESTED', 'CANCELLED'],
  DELIVERED: ['RETURN_REQUESTED', 'RETURNED'],
  RETURN_REQUESTED: ['RETURNED', 'DELIVERED'],
  RETURNED: [],
  CANCELLED: [],
};

export function roundMoney(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

export function derivePaymentStatus(totalAmount: number, amountPaid: number, amountRefunded = 0): OrderPaymentStatus {
  const total = roundMoney(totalAmount);
  const paid = roundMoney(amountPaid);
  const refunded = roundMoney(amountRefunded);

  if (refunded > 0 && refunded >= paid) return 'REFUNDED';
  if (refunded > 0 && refunded < paid) return 'PARTIALLY_REFUNDED';
  if (paid <= 0) return 'UNPAID';
  if (paid + 0.01 >= total) return 'PAID';
  return 'PARTIALLY_PAID';
}

export function shouldDeductStockForStatus(status: string): boolean {
  return ['CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status);
}

export async function createUnifiedOrder(input: UnifiedOrderInput) {
  if (!input.items || input.items.length === 0) {
    throw new Error('At least one product item is required.');
  }
  if (!input.customer?.name?.trim() || !input.customer?.phone?.trim()) {
    throw new Error('Customer full name and mobile number are required.');
  }

  const isWalkIn =
    input.orderSource === 'WALK_IN' || input.fulfillmentType === 'WALK_IN_IMMEDIATE' || input.fulfillmentType === 'STORE_PICKUP';

  if (
    !isWalkIn &&
    input.orderSource !== 'WHATSAPP' &&
    (!input.shippingAddress?.street?.trim() || !input.shippingAddress?.city?.trim())
  ) {
    throw new Error('Complete delivery address is required for shipped/delivery orders.');
  }

  const settings = await getStoreSettings();
  const actionMode = input.actionMode || (input.orderSource === 'WHATSAPP' ? 'CREATE' : 'CONFIRM');
  const isAdminCreated = Boolean(input.adminActor);

  let targetStatus: OrderStatus = 'PENDING_CONFIRMATION';
  if (actionMode === 'DRAFT') {
    targetStatus = 'DRAFT';
  } else if (actionMode === 'FULFILL') {
    targetStatus = 'DELIVERED';
  } else if (actionMode === 'CONFIRM') {
    targetStatus = 'CONFIRMED';
  } else if (input.orderSource === 'WHATSAPP') {
    targetStatus = 'PENDING_CONFIRMATION';
  }

  const deductNow = shouldDeductStockForStatus(targetStatus);
  const gstPercent = settings.shippingTax.defaultGstPercent || 5;

  // Validate variants and compute exact server-side totals
  let subtotal = 0;
  let itemDiscountsTotal = 0;
  let hasPriceOverrides = false;

  const preparedItems: Array<{
    variantId: string;
    productId: string;
    productTitle: string;
    variantTitle: string;
    sku: string;
    originalUnitPrice: number;
    unitPrice: number;
    discountAmount: number;
    taxAmount: number;
    quantity: number;
    totalPrice: number;
    priceOverridden: boolean;
    overrideReason: string | null;
  }> = [];

  for (const line of input.items) {
    const qty = parseInt(String(line.quantity), 10);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Item quantity must be at least 1.');
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: line.variantId },
      include: { product: true },
    });

    if (!variant) {
      throw new Error(`Product variant ${line.variantId} not found.`);
    }

    if (deductNow && variant.stock < qty) {
      throw new Error(
        `Insufficient stock for ${variant.product.title} (${variant.size} / ${variant.colorName}). Available: ${variant.stock}.`
      );
    }

    const catalogUnitPrice = roundMoney(variant.product.salePrice || variant.product.regularPrice);
    let unitPrice = catalogUnitPrice;
    let priceOverridden = false;

    if (
      isAdminCreated &&
      line.overrideUnitPrice !== undefined &&
      Number.isFinite(Number(line.overrideUnitPrice)) &&
      Number(line.overrideUnitPrice) !== catalogUnitPrice
    ) {
      const overridden = roundMoney(Number(line.overrideUnitPrice));
      if (overridden < 0) throw new Error('Selling price cannot be negative.');
      unitPrice = overridden;
      priceOverridden = true;
      hasPriceOverrides = true;
    }

    const rawLineSubtotal = roundMoney(unitPrice * qty);
    const itemDiscount = isAdminCreated
      ? Math.max(0, Math.min(rawLineSubtotal, roundMoney(line.itemDiscountAmount || 0)))
      : 0;
    const lineNet = roundMoney(rawLineSubtotal - itemDiscount);
    const lineTax = roundMoney(lineNet * ((variant.product.taxPercent || gstPercent) / 100));

    subtotal += rawLineSubtotal;
    itemDiscountsTotal += itemDiscount;

    preparedItems.push({
      variantId: variant.id,
      productId: variant.productId,
      productTitle: variant.product.title,
      variantTitle: `${variant.size} / ${variant.colorName}`,
      sku: variant.sku,
      originalUnitPrice: catalogUnitPrice,
      unitPrice,
      discountAmount: itemDiscount,
      taxAmount: lineTax,
      quantity: qty,
      totalPrice: lineNet,
      priceOverridden,
      overrideReason: priceOverridden ? line.overrideReason || 'Admin negotiated override' : null,
    });
  }

  subtotal = roundMoney(subtotal);
  itemDiscountsTotal = roundMoney(itemDiscountsTotal);
  const netAfterItemDiscounts = roundMoney(Math.max(0, subtotal - itemDiscountsTotal));

  // Order-level coupon or manual discount
  let orderLevelDiscount = 0;
  if (input.couponCode) {
    const code = input.couponCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (coupon && coupon.isActive) {
      if (coupon.discountType === 'PERCENTAGE') {
        orderLevelDiscount = roundMoney(netAfterItemDiscounts * (coupon.discountValue / 100));
        if (coupon.maxDiscount && orderLevelDiscount > coupon.maxDiscount) {
          orderLevelDiscount = roundMoney(coupon.maxDiscount);
        }
      } else {
        orderLevelDiscount = roundMoney(coupon.discountValue);
      }
    }
  } else if (isAdminCreated && input.orderDiscountType && input.orderDiscountType !== 'NONE') {
    const val = Math.max(0, Number(input.orderDiscountValue || 0));
    if (input.orderDiscountType === 'PERCENTAGE') {
      if (val > 100) throw new Error('Percentage discount cannot exceed 100%.');
      orderLevelDiscount = roundMoney(netAfterItemDiscounts * (val / 100));
    } else {
      orderLevelDiscount = roundMoney(val);
    }
  }

  orderLevelDiscount = Math.min(netAfterItemDiscounts, orderLevelDiscount);

  // Prepaid online gateway discount for Website Razorpay orders
  if (input.orderSource === 'WEBSITE' && input.payment?.method === 'RAZORPAY') {
    const afterCoupon = roundMoney(Math.max(0, netAfterItemDiscounts - orderLevelDiscount));
    const prepaidRate = (settings.payment.prepaidDiscountPercent ?? BRAND.prepaidDiscountPercent) / 100;
    const prepaidBonus = roundMoney(afterCoupon * prepaidRate);
    orderLevelDiscount = roundMoney(Math.min(netAfterItemDiscounts, orderLevelDiscount + prepaidBonus));
  }

  const totalDiscount = roundMoney(itemDiscountsTotal + orderLevelDiscount);
  const taxableAmount = roundMoney(Math.max(0, subtotal - totalDiscount));

  // Shipping fee
  const freeThresh = settings.shippingTax.freeShippingThreshold || BRAND.freeShippingThreshold;
  const defaultShippingFee =
    isWalkIn || input.shippingWaived
      ? 0
      : taxableAmount >= freeThresh
      ? 0
      : settings.shippingTax.standardShippingFee ?? BRAND.standardShippingFee;

  const shippingFee =
    isAdminCreated && !input.shippingWaived && input.shippingOverride !== undefined && input.shippingOverride !== null
      ? Math.max(0, roundMoney(input.shippingOverride))
      : defaultShippingFee;

  const taxAmount = roundMoney(taxableAmount * (gstPercent / 100));
  const totalAmount = roundMoney(taxableAmount + shippingFee);

  // Payment validation
  const paymentMethod = input.payment?.method || (isWalkIn ? 'CASH' : 'COD');
  let initialAmountPaid = 0;
  const requestedAmountPaid = Math.max(0, roundMoney(input.payment?.amountReceived || 0));

  // Security rule: never allow unverified Razorpay payment during creation
  const isManualPaymentMethod = ['CASH', 'COD', 'MANUAL_UPI', 'BANK_TRANSFER', 'SHOP_CARD'].includes(paymentMethod);
  if (requestedAmountPaid > 0) {
    if (!isAdminCreated || !isManualPaymentMethod) {
      throw new Error('Online gateway payments cannot be manually marked as paid without gateway verification.');
    }
    if (requestedAmountPaid > totalAmount) {
      throw new Error('Payment received cannot exceed the grand total.');
    }
    initialAmountPaid = requestedAmountPaid;
  }

  const paymentStatus =
    paymentMethod === 'TEMPORARY_PENDING'
      ? 'PAYMENT_PENDING'
      : derivePaymentStatus(totalAmount, initialAmountPaid);

  const prefixMap: Record<OrderSource, string> = {
    WEBSITE: 'LC',
    WHATSAPP: 'LC-WA',
    PHONE_CALL: 'LC-PH',
    WALK_IN: 'LC-SHP',
    MANUAL_ADMIN: 'LC-ADM',
  };
  const baseOrderNumber = generateOrderNumber();
  const orderNumber =
    input.orderSource === 'WEBSITE'
      ? baseOrderNumber
      : `${prefixMap[input.orderSource]}-${baseOrderNumber.replace('LC-', '')}`;
  const invoiceNumber = generateInvoiceNumber(orderNumber);

  // Resolve or create non-duplicate customer record inside transaction
  const cleanEmail = input.customer.email?.trim().toLowerCase() || null;
  const cleanPhone = input.customer.phone.trim();

  const order = await prisma.$transaction(async (tx) => {
    let resolvedUserId = input.customerId || null;

    if (!resolvedUserId) {
      const existingCustomer = await tx.user.findFirst({
        where: {
          OR: [
            ...(cleanEmail ? [{ email: cleanEmail }] : []),
            { phone: cleanPhone },
          ],
        },
      });

      if (existingCustomer) {
        resolvedUserId = existingCustomer.id;
      } else {
        // Offline/Guest customer record — never creates fake emails or fake verified status
        const createdCustomer = await tx.user.create({
          data: {
            name: input.customer.name.trim(),
            phone: cleanPhone,
            alternatePhone: input.customer.alternatePhone?.trim() || null,
            email: cleanEmail,
            passwordHash: null,
            customerType: isAdminCreated ? 'OFFLINE' : 'ONLINE',
            emailVerified: false,
            notes: input.customer.notes?.trim() || null,
            role: 'CUSTOMER',
            isActive: true,
          },
        });
        resolvedUserId = createdCustomer.id;

        if (input.shippingAddress?.street && input.shippingAddress?.city) {
          await tx.address.create({
            data: {
              userId: createdCustomer.id,
              fullName: input.shippingAddress.fullName || input.customer.name.trim(),
              phone: input.shippingAddress.phone || cleanPhone,
              street: input.shippingAddress.street,
              apartment: input.shippingAddress.apartment || null,
              city: input.shippingAddress.city,
              state: input.shippingAddress.state || 'Gujarat',
              postalCode: input.shippingAddress.postalCode || '360002',
              country: input.shippingAddress.country || 'India',
              isDefault: true,
              type: 'SHIPPING',
            },
          });
        }
      }
    }

    // Atomic stock deduction only when confirmed/fulfilled
    if (deductNow) {
      for (const item of preparedItems) {
        const res = await tx.productVariant.updateMany({
          where: {
            id: item.variantId,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });
        if (res.count === 0) {
          throw new Error(`Oversell blocked: insufficient live stock for ${item.productTitle} (${item.sku}).`);
        }

        await tx.inventoryTransaction.create({
          data: {
            productId: item.productId,
            variantId: item.variantId,
            type: 'ORDER_DEDUCT',
            quantityChange: -item.quantity,
            orderId: orderNumber,
            orderSource: input.orderSource,
            adminId: input.adminActor?.id || null,
            reason: `Order ${orderNumber} (${input.orderSource})`,
            notes: `${targetStatus} via ${input.orderSource}`,
          },
        });
      }
    }

    const createdOrder = await tx.order.create({
      data: {
        orderNumber,
        invoiceNumber,
        userId: resolvedUserId,
        guestEmail: cleanEmail,
        customerName: input.customer.name.trim(),
        phone: cleanPhone,
        shippingAddress: JSON.stringify(
          input.shippingAddress || {
            fullName: input.customer.name.trim(),
            phone: cleanPhone,
            street: isWalkIn ? 'In-Store Pickup / Walk-in' : 'To be confirmed',
            city: settings.brand.city,
            state: settings.brand.state,
            postalCode: settings.brand.pincode,
            country: 'India',
          }
        ),
        billingAddress: input.billingAddress ? JSON.stringify(input.billingAddress) : null,
        subtotal,
        discount: totalDiscount,
        shippingFee,
        taxAmount,
        totalAmount,
        amountPaid: initialAmountPaid,
        shippingWaived: Boolean(input.shippingWaived),
        couponCode: input.couponCode || null,
        priceOverrideNote: input.priceOverrideNote || (hasPriceOverrides ? 'Admin unit price override applied' : null),
        status: targetStatus,
        orderSource: input.orderSource,
        fulfillmentType: input.fulfillmentType || (isWalkIn ? 'WALK_IN_IMMEDIATE' : 'COURIER_SHIPPING'),
        paymentMethod,
        paymentProvider:
          paymentMethod === 'TEMPORARY_PENDING'
            ? 'PENDING_GATEWAY'
            : paymentMethod === 'WHATSAPP'
            ? 'WHATSAPP'
            : isManualPaymentMethod
            ? 'MANUAL'
            : 'RAZORPAY',
        paymentStatus,
        courierName: isWalkIn ? 'In-Store' : input.courierName || settings.shippingTax.primaryCourier || 'Delhivery Express',
        trackingNumber: input.trackingNumber || null,
        estimatedDelivery: input.estimatedDelivery ? new Date(input.estimatedDelivery) : null,
        deliveryNotes: input.deliveryNotes || null,
        adminNotes: input.adminNotes || null,
        whatsappMessage: input.whatsappMessage || null,
        stockDeducted: deductNow,
        createdByAdminId: input.adminActor?.id || null,
        createdByAdminName: input.adminActor?.name || null,
        items: {
          create: preparedItems,
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: targetStatus,
            changedByAdminId: input.adminActor?.id || null,
            changedByName: input.adminActor?.name || (input.orderSource === 'WEBSITE' ? 'Customer Checkout' : 'System'),
            notes: `Created via ${input.orderSource}`,
          },
        },
        ...(initialAmountPaid > 0
          ? {
              payments: {
                create: {
                  amount: initialAmountPaid,
                  currency: 'INR',
                  paymentMethod,
                  provider: 'MANUAL',
                  status: 'PAID',
                  isGatewayVerified: false,
                  transactionRef: input.payment?.transactionRef || null,
                  notes: input.payment?.notes || 'Initial payment recorded during manual order creation',
                  receivedBy: input.payment?.receivedBy || input.adminActor?.name || null,
                  recordedByAdminId: input.adminActor?.id || null,
                  paidAt: input.payment?.paidAt ? new Date(input.payment.paidAt) : new Date(),
                },
              },
            }
          : {}),
      },
      include: {
        items: true,
        payments: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (input.adminActor) {
      await tx.auditLog.create({
        data: {
          userId: input.adminActor.id,
          action: hasPriceOverrides ? 'MANUAL_ORDER_PRICE_OVERRIDE' : 'MANUAL_ORDER_CREATE',
          targetType: 'ORDER',
          targetId: createdOrder.orderNumber,
          details: JSON.stringify({
            orderSource: input.orderSource,
            status: targetStatus,
            totalAmount,
            initialAmountPaid,
            hasPriceOverrides,
          }),
        },
      });
    }

    return createdOrder;
  });

  return order;
}

export async function transitionOrderStatus(params: {
  orderNumber: string;
  toStatus: string;
  restoreStockOnCancelOrReturn?: boolean;
  trackingNumber?: string;
  courierName?: string;
  adminNotes?: string;
  notes?: string;
  adminActor: { id: string; name: string };
}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { orderNumber: params.orderNumber },
      include: { items: true },
    });

    if (!existing) throw new Error('Order not found');

    const allowed = VALID_TRANSITIONS[existing.status] || [];
    if (params.toStatus && params.toStatus !== existing.status && !allowed.includes(params.toStatus)) {
      throw new Error(`Invalid status transition from ${existing.status} to ${params.toStatus}.`);
    }

    const nextStatus = params.toStatus || existing.status;
    let nextStockDeducted = existing.stockDeducted;

    // 1. Deduct stock atomically if entering confirmed/fulfilled stage for the first time
    if (!existing.stockDeducted && shouldDeductStockForStatus(nextStatus)) {
      for (const item of existing.items) {
        const res = await tx.productVariant.updateMany({
          where: { id: item.variantId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (res.count === 0) {
          throw new Error(`Insufficient stock to confirm ${item.productTitle} (${item.sku}).`);
        }

        await tx.inventoryTransaction.create({
          data: {
            productId: item.productId,
            variantId: item.variantId,
            type: 'ORDER_DEDUCT',
            quantityChange: -item.quantity,
            orderId: existing.orderNumber,
            orderSource: existing.orderSource,
            adminId: params.adminActor.id,
            reason: `Order confirmed (${existing.orderSource})`,
          },
        });
      }
      nextStockDeducted = true;
    }

    // 2. Restore eligible stock once on Cancel / Return if explicitly eligible
    const shouldRestore =
      existing.stockDeducted &&
      (nextStatus === 'CANCELLED' || nextStatus === 'RETURNED') &&
      params.restoreStockOnCancelOrReturn !== false;

    if (shouldRestore) {
      for (const item of existing.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });

        await tx.inventoryTransaction.create({
          data: {
            productId: item.productId,
            variantId: item.variantId,
            type: nextStatus === 'RETURNED' ? 'RETURN_RESTORE' : 'ORDER_CANCEL_RESTORE',
            quantityChange: item.quantity,
            orderId: existing.orderNumber,
            orderSource: existing.orderSource,
            adminId: params.adminActor.id,
            reason: params.notes || `Stock restored on ${nextStatus}`,
          },
        });
      }
      nextStockDeducted = false;
    }

    const updated = await tx.order.update({
      where: { orderNumber: params.orderNumber },
      data: {
        status: nextStatus,
        stockDeducted: nextStockDeducted,
        trackingNumber: params.trackingNumber !== undefined ? params.trackingNumber : undefined,
        courierName: params.courierName !== undefined ? params.courierName : undefined,
        adminNotes: params.adminNotes !== undefined ? params.adminNotes : undefined,
        ...(nextStatus !== existing.status
          ? {
              statusHistory: {
                create: {
                  fromStatus: existing.status,
                  toStatus: nextStatus,
                  changedByAdminId: params.adminActor.id,
                  changedByName: params.adminActor.name,
                  notes: params.notes || null,
                },
              },
            }
          : {}),
      },
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    });

    await tx.auditLog.create({
      data: {
        userId: params.adminActor.id,
        action: 'ORDER_STATUS_CHANGE',
        targetType: 'ORDER',
        targetId: existing.orderNumber,
        details: JSON.stringify({ from: existing.status, to: nextStatus, stockRestored: shouldRestore }),
      },
    });

    return updated;
  });
}

export async function recordManualOrderPayment(params: {
  orderNumber: string;
  amount: number;
  paymentMethod: 'CASH' | 'COD' | 'MANUAL_UPI' | 'BANK_TRANSFER' | 'SHOP_CARD';
  transactionRef?: string;
  notes?: string;
  receivedBy?: string;
  paidAt?: string;
  adminActor: { id: string; name: string };
}) {
  const allowedManualMethods = ['CASH', 'COD', 'MANUAL_UPI', 'BANK_TRANSFER', 'SHOP_CARD'];
  if (!allowedManualMethods.includes(params.paymentMethod)) {
    throw new Error('Admins cannot manually fabricate gateway-verified Razorpay payments.');
  }

  const amount = roundMoney(params.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be positive.');
  }

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { orderNumber: params.orderNumber } });
    if (!order) throw new Error('Order not found');

    const newAmountPaid = roundMoney(order.amountPaid + amount);
    if (newAmountPaid > roundMoney(order.totalAmount) + 0.01) {
      throw new Error(`Payment exceeds remaining balance (${roundMoney(order.totalAmount - order.amountPaid)}).`);
    }

    const nextPaymentStatus = derivePaymentStatus(order.totalAmount, newAmountPaid, order.amountRefunded);

    await tx.orderPayment.create({
      data: {
        orderId: order.id,
        amount,
        currency: 'INR',
        paymentMethod: params.paymentMethod,
        provider: 'MANUAL',
        status: 'PAID',
        isGatewayVerified: false,
        transactionRef: params.transactionRef || null,
        notes: params.notes || null,
        receivedBy: params.receivedBy || params.adminActor.name,
        recordedByAdminId: params.adminActor.id,
        paidAt: params.paidAt ? new Date(params.paidAt) : new Date(),
      },
    });

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        amountPaid: newAmountPaid,
        paymentStatus: nextPaymentStatus,
      },
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    });

    await tx.auditLog.create({
      data: {
        userId: params.adminActor.id,
        action: 'MANUAL_PAYMENT_RECORDED',
        targetType: 'ORDER',
        targetId: order.orderNumber,
        details: JSON.stringify({ amount, method: params.paymentMethod, nextPaymentStatus }),
      },
    });

    return updated;
  });
}
