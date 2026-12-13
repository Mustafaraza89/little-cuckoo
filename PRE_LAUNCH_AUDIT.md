# LITTLE CUCKOO — PRE-LAUNCH TECHNICAL & SECURITY AUDIT (GATE 1)

**Audit Date:** 2026-12-14  
**Brand / Entity:** Little Cuckoo (`ANANT GARMENTS`, GSTIN: `24AETPV0153J1Z4`, UDYAM: `UDYAM-GJ-20-0300095`, Rajkot, Gujarat)  
**Production Hosting Target:** Vercel (`prj_EqHQY16by0sQTDYdAWHXo7NBsx2S`)  
**Git Remote:** `https://github.com/Mustafaraza89/little-cuckoo.git` (`main`)  
**Framework:** Next.js `13.5.6` (App Router), React `18.2.0`, TypeScript `5.3.3`, Tailwind CSS `3.4.1`, Prisma `5.7.1`

---

## 1. Executive Classification Matrix

| Module / Requirement | Status | Observed Evidence & Root Cause |
|---|---|---|
| **Next.js App Router & Tailwind UI** | Implemented and verified | Ice cream pastel theme (`#FFF8ED`, `#F3848F`, `#3689BA`, `#C8E6D5`, `#F8E5A6`), isolated `AppShell` skipping header/footer on `/admin`. |
| **Database Layer (Local vs Supabase)** | Partially implemented | `prisma/schema.prisma` uses SQLite (`file:./dev.db`); `prisma/schema.postgresql.prisma` exists. `.env.local` lacks `DATABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`, so local/serverless falls back to SQLite/embedded seed (`src/lib/prisma.ts`). Live Supabase project `umohaykjkpyshlrcdeqx` exists (`supabase_mcp` DDL/SQL requires dashboard SQL editor or `DATABASE_URL`). |
| **Customer Authentication (Email/Pass & OTP)** | Partially implemented | Custom JWT (`cuckoo_auth_token`) in `/api/auth/login` & `/api/auth/register`; 6-digit OTP UI in `OtpVerification.tsx` + `/api/auth/verify-otp`. Note: `verify-otp` contains demo bypass (`123456` / `000000`) when Supabase OTP is absent — MUST disable in production. No Forgot Password / Password Recovery page yet. |
| **Google OAuth Customer Login** | Broken | `GoogleSignInButton.tsx` redirects to `/account` after `supabase.auth.signInWithOAuth()`, but there is **no `/auth/callback` route** to exchange OAuth code or sync into `users` + set `cuckoo_auth_token` cookie, so `/account` bounces back to `/auth/login`. |
| **Admin Authentication & Isolation** | Implemented and verified | `src/middleware.ts` enforces admin role check on `/admin/*`; `AdminLayout` calls `/api/auth/me`; `AppShell` isolates admin shell. |
| **Products, Categories & Flipkart Links** | Implemented and verified | CRUD APIs, `ProductCatalogManager.tsx` Flipkart URL validation + status indicator, PDP "View on Flipkart" CTA, ProductCard badge. Missing SEO metadata fields (`seoTitle`, `seoDescription`, `ogImageUrl`) and SEO redirect table. |
| **Cart Drawer & Shopping Cart** | Implemented and verified | `CartContext` + `CartDrawer.tsx` + `/cart` with stock/pricing, coupon application, and mobile-safe checkout button. Missing WhatsApp cart ordering CTA. |
| **Checkout & Payment Gateway** | **Broken (Critical Security Gap)** | `src/app/checkout/page.tsx` skips `/api/payment/razorpay` & `/api/payment/verify`, calling `/api/checkout` directly. `/api/checkout` blindly sets `paymentStatus: 'PAID'` and `status: 'CONFIRMED'` for `RAZORPAY` without verifying payment! `/api/payment/verify` also returns `verified = true` if `RAZORPAY_KEY_SECRET` is unset. `youpi-pg` not installed (pending Gate 4 audit & approval). |
| **Technical SEO (20 Checks)** | Partially implemented | Basic `robots.ts`, `sitemap.ts`, and `layout.tsx` metadata exist. **Missing:** custom `not-found.tsx` (HTTP 404), permanent 301/308 redirects (alias routes use 307 `redirect()`), per-page canonicals, `Product`/`Organization`/`BreadcrumbList`/`Article` JSON-LD, visible PDP breadcrumbs, branded `1200x630` OG image, `images.formats` WebP/AVIF, GA4 tracking, Search Console setup. `metadataBase` defaults to `http://localhost:3000`. |
| **Legal Pages & Compliance** | Partially implemented | All 7 policy routes exist with verified ANANT GARMENTS / GSTIN / UDYAM details. Privacy Policy omits Google OAuth, Email OTP, Supabase, GA4, WhatsApp, and Flipkart disclosures. Pages are static JSX, not CMS-editable. |
| **Contact Form (`/contact`)** | **Broken (Mock Only)** | `src/app/contact/page.tsx` runs `setSubmitted(true)` on `onSubmit` with zero backend API, zero DB persistence, zero email notification, and no Admin Enquiries inbox. Footer newsletter also uses `alert()`. |
| **WhatsApp Ordering System** | Not implemented | Zero Admin WhatsApp settings, zero product/cart WhatsApp ordering, zero floating support button, zero `orderSource` (`WEBSITE` / `WHATSAPP` / `MANUAL`) tracking. |
| **Admin Store Settings (`/admin/settings`)** | Broken (Read-Only UI) | `src/app/admin/settings/page.tsx` renders static `readOnly` inputs and fake `rzp_live_cuckoo_demo` text with no save API or tabs. |
| **Admin Analytics (`/admin/analytics`)** | Broken (Hardcoded Mock) | Displays hardcoded static metrics (`₹1,84,520`, `218 orders`) instead of Prisma aggregates. |
| **youPI PG Repository Verification** | Audited (Pending Gate 4 Approval) | Exact repo verified: `https://github.com/youpi-pg/YouPI-PG`. Flags critical commercial/NPCI/compliance/architecture blockers (see `YOUPI_PG_REPOSITORY_AUDIT.md`). |

---

## 2. Detailed Technical Inventory

### 2.1 Framework, Dependencies & Runtime
- **Next.js:** `13.5.6` App Router
- **React:** `18.2.0`
- **ORM:** Prisma `5.7.1` (`@prisma/client` + `prisma`)
- **Supabase SDK:** `@supabase/supabase-js` (`^2.119.0`), `@supabase/ssr` (`^0.12.7`)
- **Auth Helpers:** `bcryptjs`, `jsonwebtoken`
- **Icons & Styling:** `lucide-react`, `tailwindcss` `3.4.1`, `clsx`, `tailwind-merge`

### 2.2 Routing Architecture
- **Storefront Public Pages:** `/`, `/shop`, `/collections`, `/product/[slug]`, `/about`, `/blog`, `/blog/[slug]`, `/contact`, `/faqs`, `/size-guide`, `/track-order`
- **Legacy / Redirect Alias Pages (currently 307 temp redirects):** `/collections/[slug]`, `/products/[slug]`, `/faq`, `/terms`
- **Legal Pages:** `/privacy-policy`, `/terms-of-service`, `/shipping-policy`, `/return-policy`, `/refund-policy`, `/cancellation-policy`, `/cookie-policy`
- **Auth Pages:** `/auth/login`, `/auth/register`, `/login`, `/register` (missing `/auth/callback`, `/auth/forgot-password`, `/auth/reset-password`)
- **Customer Protected Pages:** `/account`, `/account/orders`, `/account/addresses`, `/account/profile`, `/cart`, `/wishlist`, `/checkout`, `/order-success/[orderNumber]`
- **Admin Pages (Protected by `src/middleware.ts` + `AdminLayout`):** `/admin`, `/admin/login`, `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/inventory`, `/admin/customers`, `/admin/cms`, `/admin/media`, `/admin/coupons`, `/admin/reviews`, `/admin/analytics`, `/admin/users`, `/admin/settings`

### 2.3 Security & Hardcoded Data Findings
1. **Unverified Online Payment Confirmation (`/api/checkout` & `/api/payment/verify`):** Accepting browser-reported payment or blindly marking `RAZORPAY` orders `PAID` without server-side cryptographic signature verification allows free order spoofing.
2. **OTP Demo Backdoor (`/api/auth/verify-otp`):** Codes `123456` / `000000` bypass verification. Must only allow explicit dev flag when `NODE_ENV !== 'production'` and never in production.
3. **JWT Secret Fallback (`src/lib/auth.ts`):** Falls back to `'little-cuckoo-super-secret-key-2026'` if `JWT_SECRET` env var is missing.
4. **Hardcoded Admin Analytics (`src/app/admin/analytics/page.tsx`) & Mock Contact Form (`src/app/contact/page.tsx`).**
5. **Localhost Leak Risk in SEO (`src/app/layout.tsx`, `robots.ts`, `sitemap.ts`):** All default to `http://localhost:3000` if `NEXT_PUBLIC_SITE_URL` is unset.

---

## 3. Immediate Remediation Roadmap (Gates 2 → 4)
1. **Gate 2 (SEO & Compliance):** Build central SEO helper (`src/lib/seo.ts`), custom `not-found.tsx`, permanent 308/301 redirects + Admin Redirect Manager, branded `1200x630` dynamic OG image (`opengraph-image.tsx`), full JSON-LD suite (`Organization`, `OnlineStore`, `WebSite`, `Product`, `Offer`, `BreadcrumbList`, `Article`), visible breadcrumbs, `next.config.js` AVIF/WebP image optimization, GA4 + consent component, Search Console verification meta tag support, updated CMS-editable Legal Policies, and working DB-backed Contact Form + Admin Enquiries.
2. **Gate 3 (WhatsApp Ordering & Store Settings):** Upgrade Prisma schema (`WebsiteSetting` integration keys, `Order.orderSource`, `Order.whatsappRequestStatus`, `ContactEnquiry`, `RedirectRule`, Product SEO fields), build 12-tab **Admin Store Settings**, implement product-wise & cart-wise WhatsApp ordering + floating support widget + Admin WhatsApp Order Requests workflow.
3. **Gate 4 (YouPI PG Audit Gate):** Deliver `YOUPI_PG_REPOSITORY_AUDIT.md` detailing exact repository findings and wait for owner approval before installing any third-party payment repository.
