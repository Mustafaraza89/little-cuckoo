export interface WhatsAppCartItem {
  title: string;
  sku: string;
  size: string;
  colorName: string;
  quantity: number;
  price: number;
}

export function sanitizeWhatsAppNumber(countryCode: string, phone: string): string {
  const cc = (countryCode || '91').replace(/[^\d]/g, '');
  let num = (phone || '').replace(/[^\d]/g, '');
  if (num.startsWith(cc) && num.length > 10) {
    return num;
  }
  return `${cc}${num}`;
}

export function buildWhatsAppClickToChatUrl(
  countryCode: string,
  phone: string,
  message: string
): string {
  const target = sanitizeWhatsAppNumber(countryCode, phone);
  if (!target || target.length < 10) return '#';
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
}

export function buildProductWhatsAppMessage(params: {
  template?: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
  productUrl: string;
}): string {
  const defaultTemplate =
    'Hello Little Cuckoo!\n\nI would like to order the following product:\n\nProduct: {{productName}}\nSKU: {{sku}}\nSize: {{size}}\nColor: {{color}}\nQuantity: {{quantity}}\nPrice: ₹{{price}}\n\nProduct Link:\n{{productUrl}}\n\nPlease confirm availability, delivery charges and payment options.\n\nThank you!';

  const tpl = params.template?.trim() || defaultTemplate;

  return tpl
    .replace(/\{\{productName\}\}/g, params.productName)
    .replace(/\{\{sku\}\}/g, params.sku)
    .replace(/\{\{size\}\}/g, params.size)
    .replace(/\{\{color\}\}/g, params.color)
    .replace(/\{\{quantity\}\}/g, String(params.quantity))
    .replace(/\{\{price\}\}/g, String(params.price))
    .replace(/\{\{productUrl\}\}/g, params.productUrl);
}

export function buildCartWhatsAppMessage(params: {
  template?: string;
  orderRef?: string;
  items: WhatsAppCartItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  taxAmount: number;
  total: number;
}): string {
  // Keep URL concise for large carts
  const isLargeCart = params.items.length > 6;
  const itemsList = isLargeCart
    ? `${params.items
        .slice(0, 4)
        .map(
          (item, i) =>
            `${i + 1}. ${item.title} (${item.sku}, ${item.size}, ${item.colorName}) x${item.quantity} = ₹${item.price * item.quantity}`
        )
        .join('\n')}\n...and ${params.items.length - 4} more items (see Order Ref: ${params.orderRef || 'Cart Summary'}).`
    : params.items
        .map(
          (item, i) =>
            `${i + 1}. ${item.title}\n   SKU: ${item.sku} | Size: ${item.size} | Color: ${item.colorName}\n   Qty: ${item.quantity} × ₹${item.price} = ₹${item.price * item.quantity}`
        )
        .join('\n\n');

  const shippingLabel =
    params.shippingFee === 0
      ? 'FREE (subject to pincode check)'
      : `₹${params.shippingFee} (final fee confirmed before dispatch)`;

  const defaultTemplate =
    'Hello Little Cuckoo!\n\nI would like to place a cart order request:\n\nOrder Reference: {{orderRef}}\n{{itemsList}}\n\nSubtotal: ₹{{subtotal}}\nDiscount: ₹{{discount}}\nEstimated Shipping: {{shipping}}\nEstimated Tax (Incl.): ₹{{tax}}\nEstimated Total: ₹{{total}}\n\nPlease confirm availability, delivery charges and payment options.\n\nThank you!';

  const tpl = params.template?.trim() || defaultTemplate;

  return tpl
    .replace(/\{\{orderRef\}\}/g, params.orderRef || 'Pending Confirmation')
    .replace(/\{\{itemsList\}\}/g, itemsList)
    .replace(/\{\{subtotal\}\}/g, String(params.subtotal))
    .replace(/\{\{discount\}\}/g, String(params.discount))
    .replace(/\{\{shipping\}\}/g, shippingLabel)
    .replace(/\{\{tax\}\}/g, String(params.taxAmount))
    .replace(/\{\{total\}\}/g, String(params.total));
}
