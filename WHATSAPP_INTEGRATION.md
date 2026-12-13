# LITTLE CUCKOO — WHATSAPP BUSINESS ORDERING REPORT (GATE 3)

**Date:** 2026-12-14  
**Configured Business Number Default:** `+91 9824951223` (Editable in `Admin → Store Settings → WhatsApp`)

## Implemented Capabilities

1. **Admin WhatsApp Configuration (`Admin → Store Settings → WhatsApp`):**
   - Persists in `website_settings` (`key = 'whatsapp'`) via `/api/admin/settings`.
   - Controls country code, phone number, display name, ordering toggle, support toggle, floating widget visibility, PDP/Cart button visibility, working hours, and customizable product & cart message templates.
2. **Product-Wise WhatsApp Ordering (`ProductDetailClient.tsx`):**
   - Renders secondary **"Order via WhatsApp"** button below *Add to Bag* and *Instant Buy Now*.
   - Validates selected variant (`size`, `color`, `sku`), `quantity`, and live `stock > 0`.
   - Calls `POST /api/orders/whatsapp-request` and opens `https://wa.me/{phone}?text=...` with dynamic URL-encoded message and canonical product link.
3. **Cart & Checkout WhatsApp Ordering (`CartDrawer.tsx`, `src/app/cart/page.tsx`, `src/app/checkout/page.tsx`):**
   - Shared `WhatsAppOrderButton.tsx` sends cart items, SKUs, sizes, colors, unit prices, subtotal, discount, estimated shipping, estimated GST, estimated total, and created order reference (`LC-WA-...`).
   - Concise summary truncation automatically activates for carts exceeding 6 items to avoid URL-length issues.
4. **Stock Safety & Order Tracking (`Admin → Orders & Shipments`):**
   - WhatsApp orders are saved with `orderSource = 'WHATSAPP'` and `status = 'REQUEST_CREATED'` **without deducting inventory** until an Admin explicitly confirms the order (`CONFIRMED` / `PROCESSING`), triggering atomic stock deduction inside `/api/orders/[orderNumber]`.
5. **Floating WhatsApp Care Button (`FloatingWhatsAppButton.tsx`):**
   - Automatically hides on `/admin/*`, `/cart`, `/checkout`, `/order-success/*`, and whenever `CartDrawer` is open. Raises above the sticky mobile Add-to-Bag bar on `/product/*`.
