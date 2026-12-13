# LITTLE CUCKOO — PRODUCTION READINESS SUMMARY

## Ready & Verified in Application Code

- **Unified Order Management System**: All 5 sales channels (`WEBSITE`, `WHATSAPP`, `PHONE_CALL`, `WALK_IN`, `MANUAL_ADMIN`) operate on one PostgreSQL/Prisma order engine (`src/lib/order-service.ts`) and shared variant inventory.
- **Manual Order Creation & Invoices**: `/admin/orders/create`, `/admin/orders/[orderNumber]`, and `/admin/orders/[orderNumber]/invoice` (A4 & 80mm receipt) are live and tested.
- **Live Sales & GST Dashboard/Reports**: `/admin` and `/admin/reports` compute Net Sales, Paid, Outstanding Balance, Refunds, Channel Breakdown, Top Sellers, Low Stock, Intrastate CGST/SGST, and Interstate IGST directly from the database with CSV & Excel exports.
- **YouPI PG Removed**: Replaced cleanly with official `razorpay` SDK (`src/lib/razorpay.ts`), disabled via `RAZORPAY_ENABLED=false` pending owner credentials.
- **WhatsApp Business Preserved**: `+91 9824951223` maintained identically across storefront ordering, cart requests, support widget, and admin outbound outreach.
- **Authentication**: Email OTP verification, login, and `/auth/forgot-password` + `/auth/reset-password` wired; Google Sign-In code ready and safely hidden while `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false`.

## Explicitly Pending Owner Approvals & External Credentials (Do Not Deploy Live Payments Until Done)

1. Execute `prisma/migrations/002_unified_oms_razorpay.sql` on destination Supabase PostgreSQL database after owner migration approval.
2. Supply Razorpay Key ID, Key Secret, and Webhook Secret when ready to enable online checkout (`RAZORPAY_ENABLED=true`).
3. Configure Google Cloud OAuth + Supabase Google provider and set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` when ready.
4. Configure GA4 Measurement ID (`G-...`), Search Console verification token, and production SMTP in Supabase Dashboard when ready.
5. Explicit owner approval required before any production environment switch or Vercel production deployment.
