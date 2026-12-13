# LITTLE CUCKOO — RAZORPAY SETUP GUIDE

**Current Code Status:** **CODE READY — CREDENTIALS AND END-TO-END TESTING PENDING**  
**SDK Installed:** Official `razorpay` npm package in `package.json`  
**Activation State:** Disabled by default (`RAZORPAY_ENABLED=false`)

---

## Implemented Endpoints & Utilities

- `src/lib/razorpay.ts`: Official SDK initialization, `createRazorpayOrder`, `verifyRazorpayCheckoutSignature`, `verifyRazorpayWebhookSignature`, and `createRazorpayPaymentLink`.
- `POST /api/payment/razorpay`: Creates a Razorpay Order (`INR`, minor paise units); returns HTTP `503 RAZORPAY_DISABLED` while credentials/activation are pending.
- `POST /api/payment/verify`: HMAC-SHA256 signature verification (`razorpay_order_id|razorpay_payment_id`) + atomic `OrderPayment` ledger insert & stock deduction.
- `POST /api/payment/razorpay/webhook`: Verifies `x-razorpay-signature` on raw body using `RAZORPAY_WEBHOOK_SECRET`, enforces idempotency via `PaymentWebhookEvent`, handles `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`, and logs `payment.authorized` without prematurely marking unpaid captures as paid.
- `POST /api/admin/orders/[id]/payment-link`: Generates Razorpay Payment Links for outstanding order balances (disabled until activated).

## Owner Activation Steps (When Ready)

1. Sign in to [Razorpay Dashboard](https://dashboard.razorpay.com/) and complete merchant KYC.
2. Generate **Test** or **Live** API Keys (`Key ID` and `Key Secret`).
3. Create a Webhook pointing to `https://your-production-domain.com/api/payment/razorpay/webhook` subscribing to `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, and set a strong Webhook Secret.
4. Set environment variables in Vercel Project Settings (and `.env.local` for testing):
   - `RAZORPAY_KEY_ID=...`
   - `RAZORPAY_KEY_SECRET=...`
   - `RAZORPAY_WEBHOOK_SECRET=...`
   - `RAZORPAY_ENABLED=true`
5. In Admin Panel → **Store Settings → Payments**, switch Online Gateway Mode to **Razorpay** and click Save.
