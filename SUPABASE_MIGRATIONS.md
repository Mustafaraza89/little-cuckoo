# LITTLE CUCKOO — SUPABASE MIGRATIONS LOG

## Migration Files

1. `prisma/migrations/001_seo_whatsapp_enquiries.sql` — SEO fields, Flipkart links, Contact Enquiries, Redirect Rules, Store Settings.
2. `prisma/migrations/002_unified_oms_razorpay.sql` — Additive Unified OMS schema:
   - Extends `User` (`email` & `passwordHash` nullable for offline customers, adds `alternatePhone`, `customerType`, `emailVerified`, `notes`).
   - Extends `Order` (`amountPaid`, `amountRefunded`, `shippingWaived`, `priceOverrideNote`, `fulfillmentType`, `stockDeducted`, `createdByAdminId`, `createdByAdminName`, `deliveryNotes`).
   - Extends `OrderItem` (`originalUnitPrice`, `discountAmount`, `taxAmount`, `priceOverridden`, `overrideReason`).
   - Extends `InventoryTransaction` (`productId`, `orderId`, `orderSource`, `adminId`, `reason`).
   - Adds `OrderPayment`, `OrderStatusHistory`, and `PaymentWebhookEvent` tables with RLS policies and indexes.

## Schema Sync Status

- **Local Development DB (`prisma/dev.db`)**: Synced via `npx prisma db push` & `npx prisma generate`.
- **PostgreSQL Schema (`prisma/schema.postgresql.prisma`)**: Updated to match `prisma/schema.prisma`.
- **Live Supabase Execution**: Awaits owner approval and execution of `prisma/migrations/002_unified_oms_razorpay.sql` in Supabase SQL Editor (or `prisma db push` against `DIRECT_URL`).
- **Safety Guarantees**: Existing customer/order columns preserved (`paymentProvider` retained); zero destructive `DROP` statements.
