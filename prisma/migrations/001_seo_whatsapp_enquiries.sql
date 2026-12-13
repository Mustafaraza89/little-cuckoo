-- Gate 2 & Gate 3 Migration for Supabase PostgreSQL
-- Adds SEO metadata columns, WhatsApp Order Source fields, Contact Enquiries, and Redirect Rules

ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "seo_title" TEXT;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "seo_description" TEXT;

ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seo_title" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seo_description" TEXT;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "og_image_url" TEXT;

ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "order_source" TEXT NOT NULL DEFAULT 'WEBSITE';
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "payment_provider" TEXT;
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "payment_verified_at" TIMESTAMP(3);
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "whatsapp_message" TEXT;

CREATE TABLE IF NOT EXISTS "contact_enquiries" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "subject" TEXT NOT NULL,
    "order_number" TEXT,
    "message" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "admin_notes" TEXT,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "contact_enquiries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "redirect_rules" (
    "id" TEXT NOT NULL,
    "source_path" TEXT NOT NULL,
    "destination_path" TEXT NOT NULL,
    "status_code" INTEGER NOT NULL DEFAULT 301,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "hit_count" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "redirect_rules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "redirect_rules_source_path_key" ON "redirect_rules"("source_path");

ALTER TABLE "contact_enquiries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "redirect_rules" ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS "Allow public read active redirects" ON "redirect_rules" FOR SELECT USING ("is_active" = true);
CREATE POLICY IF NOT EXISTS "Allow public insert contact enquiry" ON "contact_enquiries" FOR INSERT WITH CHECK (true);
