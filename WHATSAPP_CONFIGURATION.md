# LITTLE CUCKOO — WHATSAPP CONFIGURATION GUIDE

## Existing Verified Business WhatsApp Number

- **Country Code:** `91`
- **Business WhatsApp Phone:** `9824951223` (`+91 9824951223` from `BRAND.phone` / `DEFAULT_STORE_SETTINGS.whatsapp`)
- Preserved untouched across all customer ordering and support flows.

## Channels Supported

1. **Product Page (`Order via WhatsApp`)**: Validates selected variant/size/color/quantity & live stock before opening `wa.me/919824951223`.
2. **Cart & Checkout (`Order Cart via WhatsApp`)**: Calls `POST /api/orders/whatsapp-request`, logs a non-confirmed unified order (`orderSource: 'WHATSAPP'`, `status: 'PENDING_CONFIRMATION'`, `stockDeducted: false`), and opens click-to-chat with formatted summary & `LC-WA-...` reference.
3. **Floating WhatsApp Support Button**: Configurable from Admin → **Store Settings → WhatsApp**.
4. **Admin Outbound Customer Communication (`/admin/orders/[orderNumber]`)**: Opens click-to-chat targeting the **customer's** phone number (`order.phone`) for Order Confirmation, Payment Reminder, Shipping Details, and Full Order Summary (user-initiated; never fires unapproved automated messages).
