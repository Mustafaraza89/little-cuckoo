# LITTLE CUCKOO — UNIFIED ORDER ARCHITECTURE

## Single Source of Truth (`src/lib/order-service.ts`)

All five order channels (`WEBSITE`, `WHATSAPP`, `PHONE_CALL`, `WALK_IN`, `MANUAL_ADMIN`) share one unified backend engine and PostgreSQL/Prisma schema (`Order`, `OrderItem`, `OrderPayment`, `OrderStatusHistory`, `InventoryTransaction`, `AuditLog`).

### Core Entry Points

- **`createUnifiedOrder(input: UnifiedOrderInput)`**:
  - Called by `POST /api/checkout` (`WEBSITE`)
  - Called by `POST /api/orders/whatsapp-request` (`WHATSAPP`)
  - Called by `POST /api/admin/orders/create` (`PHONE_CALL`, `WHATSAPP`, `WALK_IN`, `MANUAL_ADMIN`)
- **`transitionOrderStatus(...)`**:
  - Enforces valid state machine transitions (`DRAFT` → `PENDING_CONFIRMATION` → `CONFIRMED` → `PROCESSING` → `PACKED` → `SHIPPED` → `OUT_FOR_DELIVERY` → `DELIVERED`, plus `CANCELLED` / `RETURN_REQUESTED` / `RETURNED`).
  - Records every transition in `OrderStatusHistory` and `AuditLog`.
- **`recordManualOrderPayment(...)`**:
  - Rejects fabrication of `RAZORPAY` gateway-verified entries by admins.
  - Appends immutable `OrderPayment` ledger rows and recalculates `Order.amountPaid` and `Order.paymentStatus` via `derivePaymentStatus(totalAmount, amountPaid, amountRefunded)`.

### Payment State vs Fulfillment State Separation

- **Fulfillment `status`**: `DRAFT`, `PENDING_CONFIRMATION`, `CONFIRMED`, `PROCESSING`, `PACKED`, `SHIPPED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`, `RETURN_REQUESTED`, `RETURNED`.
- **Financial `paymentStatus`**: `UNPAID`, `PAYMENT_PENDING`, `PARTIALLY_PAID`, `PAID`, `FAILED`, `REFUNDED`, `PARTIALLY_REFUNDED`.
