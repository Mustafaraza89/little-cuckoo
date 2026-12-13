-- Migration 002: Unified Order Management System, Multi-Payment Ledger, Inventory Traceability, and Razorpay Webhook Logs
-- Safe additive migration preserving all historical records.

ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "users" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "alternate_phone" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "customer_type" TEXT NOT NULL DEFAULT 'ONLINE';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "notes" TEXT;

ALTER TABLE "inventory_transactions" ADD COLUMN IF NOT EXISTS "product_id" TEXT;
ALTER TABLE "inventory_transactions" ADD COLUMN IF NOT EXISTS "order_id" TEXT;
ALTER TABLE "inventory_transactions" ADD COLUMN IF NOT EXISTS "order_source" TEXT;
ALTER TABLE "inventory_transactions" ADD COLUMN IF NOT EXISTS "admin_id" TEXT;
ALTER TABLE "inventory_transactions" ADD COLUMN IF NOT EXISTS "reason" TEXT;

ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "amount_paid" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "amount_refunded" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shipping_waived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "price_override_note" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "fulfillment_type" TEXT NOT NULL DEFAULT 'COURIER_SHIPPING';
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "stock_deducted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "created_by_admin_id" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "created_by_admin_name" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "delivery_notes" TEXT;

ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "original_unit_price" DOUBLE PRECISION;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "discount_amount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "tax_amount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "price_overridden" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "override_reason" TEXT;

CREATE TABLE IF NOT EXISTS "order_payments" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "payment_method" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'MANUAL',
    "status" TEXT NOT NULL DEFAULT 'PAID',
    "is_gateway_verified" BOOLEAN NOT NULL DEFAULT false,
    "transaction_ref" TEXT,
    "gateway_order_id" TEXT,
    "gateway_payment_id" TEXT,
    "notes" TEXT,
    "received_by" TEXT,
    "recorded_by_admin_id" TEXT,
    "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_payments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "order_payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "order_payments_gateway_payment_id_key" ON "order_payments"("gateway_payment_id");

CREATE TABLE IF NOT EXISTS "order_status_history" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT NOT NULL,
    "changed_by_admin_id" TEXT,
    "changed_by_name" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_status_history_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "order_status_history_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "payment_webhook_events" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'RAZORPAY',
    "event_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "order_number" TEXT,
    "payment_id" TEXT,
    "amount_in_paise" INTEGER,
    "payload" TEXT NOT NULL,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "payment_webhook_events_event_id_key" ON "payment_webhook_events"("event_id");

ALTER TABLE "order_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_webhook_events" ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS "Users read own order payments" ON "order_payments" FOR SELECT USING (EXISTS (SELECT 1 FROM "orders" WHERE "orders".id = "order_payments".order_id AND "orders".user_id = auth.uid()::text));
CREATE POLICY IF NOT EXISTS "Users read own order history" ON "order_status_history" FOR SELECT USING (EXISTS (SELECT 1 FROM "orders" WHERE "orders".id = "order_status_history".order_id AND "orders".user_id = auth.uid()::text));
