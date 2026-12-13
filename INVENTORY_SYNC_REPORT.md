# LITTLE CUCKOO — INVENTORY SYNCHRONIZATION REPORT

## Overview

All website checkouts, WhatsApp confirmed requests, phone orders, and boutique walk-in sales operate against the single `ProductVariant.stock` column using atomic conditional updates.

## Mechanisms Implemented (`src/lib/order-service.ts`, `src/app/api/payment/*`)

1. **Oversell Prevention**:
   - Stock deduction uses `tx.productVariant.updateMany({ where: { id: variantId, stock: { gte: qty } }, data: { stock: { decrement: qty } } })` inside a database transaction (`prisma.$transaction`).
   - If `count === 0`, the transaction rolls back with an explicit insufficient stock error.
2. **Non-Deduction States**:
   - `DRAFT`, `PENDING_CONFIRMATION`, `REQUEST_CREATED`, and `AWAITING_PAYMENT` never decrement inventory.
   - `Order.stockDeducted` tracks whether inventory has been deducted (`false` vs `true`) so double deductions cannot happen.
3. **WhatsApp Safety Rule**:
   - Clicking **Order via WhatsApp** creates a `PENDING_CONFIRMATION` request (`stockDeducted: false`). Inventory is deducted only when an admin confirms the order in Admin Panel or customer completes verified online payment.
4. **Cancellation & Return Stock Restoration**:
   - When an order with `stockDeducted === true` moves to `CANCELLED` or `RETURNED` and `restoreStockOnCancelOrReturn !== false`, `transitionOrderStatus()` increments `ProductVariant.stock` once, sets `stockDeducted = false`, and logs `ORDER_CANCEL_RESTORE` / `RETURN_RESTORE`.
   - Damaged/non-returnable items can opt out by unchecking "Restore eligible items to live stock" on `/admin/orders/[orderNumber]`.
5. **Audit Trail (`InventoryTransaction`)**:
   - Every movement stores `productId`, `variantId`, `quantityChange`, `type`, `orderId`, `orderSource`, `adminId`, and `reason`.
