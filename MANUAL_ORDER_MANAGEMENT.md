# LITTLE CUCKOO — MANUAL ORDER MANAGEMENT GUIDE

## Overview

Authorized administrators can enter orders received via phone calls, WhatsApp chats, or physical boutique visits directly at `/admin/orders/create` (also reachable via `+ Create Order` on `/admin` and `/admin/orders`).

## Supported Channels

- `PHONE_CALL` (Purple badge)
- `WHATSAPP` (Green badge)
- `WALK_IN` (Orange badge)
- `MANUAL_ADMIN` (Neutral badge)
- `WEBSITE` (Blue badge — created via storefront `/checkout`)

## Key Capabilities (`/admin/orders/create` & `src/app/api/admin/orders/create/route.ts`)

1. **Customer Resolution (`GET /api/admin/orders/lookup?type=customer`)**:
   - Search existing customers by name, mobile number, email, or customer ID.
   - Displays past order counts and auto-loads default saved delivery address.
   - Supports creating offline (`OFFLINE`) customers with Name + Mobile only — does **not** fabricate fake email addresses, passwords, or mark emails verified.
2. **Product & Variant Selector (`GET /api/admin/orders/lookup?type=product`)**:
   - Displays thumbnail, SKU, category, live price, and live variant stock.
   - Supports selling price overrides, per-item ₹ discounts, and audit override reasons.
3. **Delivery & Fulfillment Modes**:
   - `HOME_DELIVERY`, `STORE_PICKUP`, `LOCAL_DELIVERY`, `COURIER_SHIPPING`, `WALK_IN_IMMEDIATE`.
   - Street shipping address is automatically optional for walk-in/store pickup orders, defaulting shipping to ₹0.
4. **Partial / Advance & Multi-Method Payments**:
   - Supported manual payment methods: `CASH`, `COD`, `MANUAL_UPI`, `BANK_TRANSFER`, `SHOP_CARD`.
   - Gateway options (`RAZORPAY`, `RAZORPAY_LINK`) remain visibly disabled until credentials and `RAZORPAY_ENABLED=true` are activated.
   - Supports advance payments (e.g., ₹500 received on a ₹2,000 order) with automatic `PARTIALLY_PAID` / `PAID` computation and follow-up payment collection in `/admin/orders/[orderNumber]`.
5. **Creation Modes**:
   - **Save Draft (`DRAFT`)**: Saves record without deducting live stock.
   - **Save Pending (`CREATE`)**: Creates `PENDING_CONFIRMATION` without deducting live stock.
   - **Create & Confirm (`CONFIRM`)**: Atomically deducts variant stock and writes `InventoryTransaction` audit entries.
   - **Create & Mark Walk-in Fulfilled (`FULFILL`)**: Marks walk-in order `DELIVERED` and deducts stock in one step.
   - **Create & Print Tax Invoice**: Creates and navigates directly to `/admin/orders/[orderNumber]/invoice` (supports both A4 and 80mm shop receipt print views).
