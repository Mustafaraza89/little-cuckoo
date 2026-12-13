# LITTLE CUCKOO — GOOGLE ANALYTICS 4 SETUP GUIDE

**Code Status:** **Google Analytics — Code Ready / Measurement ID Pending**  
**Privacy & Separation Guarantees:**
- Script does **not** load until `GA_ENABLED=true` AND a valid `G-...` Measurement ID is saved AND host is non-localhost AND user is not on `/admin/*`.
- PII keys (`email`, `phone`, `mobile`, `otp`, `password`, `address`, `customerName`) are stripped in `src/lib/analytics.ts`.
- Duplicate `purchase` events are blocked via `sessionStorage` transaction deduplication (`lc_ga_tx_<orderNumber>`).
- **Important Reporting Distinction:** Offline `PHONE_CALL`, `WALK_IN`, and `MANUAL_ADMIN` orders stay strictly in Supabase Admin Reports (`/admin/reports`) and are never reported as browser conversions.

## Pre-Wired eCommerce Events (`src/lib/analytics.ts`)

- Standard: `page_view`, `view_item_list`, `select_item`, `view_item`, `search`, `add_to_cart`, `remove_from_cart`, `view_cart`, `add_to_wishlist`, `begin_checkout`, `add_shipping_info`, `add_payment_info`, `purchase`, `refund`, `login`, `sign_up`.
- Custom: `whatsapp_order_click`, `whatsapp_support_click`, `flipkart_product_click`, `contact_form_submit`.

## Owner Activation Steps

1. Create a Google Analytics 4 Property and Web Data Stream (`G-XXXXXXXXXX`).
2. Set `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX` and `GA_ENABLED=true` in Vercel Environment Variables.
3. In Admin Panel → **Store Settings → Analytics**, enter the same `G-...` ID and enable **Enable GA4 eCommerce Tracking**.
4. Verify live events in GA4 **Admin → DebugView** on the deployed production domain.
