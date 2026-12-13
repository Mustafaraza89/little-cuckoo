# YOUPI PG REPOSITORY & SECURITY AUDIT (GATE 4)

**Audit Date:** 2026-12-14  
**Verified Repository:** [`https://github.com/youpi-pg/YouPI-PG`](https://github.com/youpi-pg/YouPI-PG)  
**Maintainers:** Originally created by `gxurav1710` (Gaurav), maintained by `Zenuxs` (`zenuxs.in`)  
**Branch / Activity:** `main`, last pushed `2026-12-01T03:41:57Z`, `3,318` stars, `1,177` forks, `35` open issues, no official GitHub Releases (`404` on `/releases/latest`).

---

## 1. Repository Technical Profile

| Field | Observed Value |
|---|---|
| **Package Name / Version** | `youpi-pg` v`1.0.0` (`private: true`, npm workspaces `packages/*`, `apps/*`) |
| **Runtime Requirement** | Node.js `>=24.22.1`, TypeScript `^7.0.2`, `better-sqlite3` native addon |
| **Deployment Model** | Standalone persistent backend process (Docker / Render / Linux or Windows VPS) with local SQLite WAL database (`apps/payment-api`) + optional Android APK SMS observer / Gmail OAuth2 / WhatsApp session |
| **License Status** | **CRITICAL:** GitHub API reports `license: null` (no root `LICENSE` file). `package.json` declares `"license": "Commercial"` with `"private": true`. **Commercial open-source usage rights are ambiguous and require explicit author permission.** |
| **Integration Mechanism** | HTTP API (`YOUPI_API_URL`, `YOUPI_MERCHANT_ID`, `YOUPI_MERCHANT_API_KEY`), `youpi.js` universal script / redirect checkout URL, and HMAC-SHA256 signed webhooks (`YOUPI_WEBHOOK_SECRET`, `X-Gateway-Delivery-Id`). |
| **Supported Payment Methods** | Direct P2P/Merchant UPI Intent & Dynamic Vector SVG QR, Manual UPI UTR submission (`MANUAL_UPI`), Offline POS Cash/Card at till. **Does NOT support automated Credit/Debit Card processing, NetBanking, or instant automated RBI-aggregator refunds.** |

---

## 2. Security & Commercial Legitimacy Audit (Requirement #28)

### Findings Observed Directly in Upstream Documentation (`README.md`, `SECURITY_AUDIT.md`, `PAYMENT_INTEGRATION_GUIDE.md`)

1. **Explicitly Marked Non-Production / Experimental:**
   - `SECURITY_AUDIT.md` states verbatim: **`Status: EXPERIMENTAL; NOT APPROVED FOR REAL-MONEY PRODUCTION.`**
   - `README.md` states verbatim: **`YOUPI PG V2 is an independent, experimental research and learning project. It is not represented as a certified, bank-approved, NPCI-approved, audited, or production-ready payment gateway.`**
2. **No NPCI / RBI Authorization:**
   - Not affiliated with or certified by NPCI, RBI, or any Indian acquiring bank. Does not authorize operating a regulated payment aggregator.
3. **Observer Verification Is Not Proof of Settlement:**
   - Upstream `PAYMENT_INTEGRATION_GUIDE.md` & `README.md` explicitly warn: *"A UTR, QR scan, browser callback, observer alert, or signed gateway webhook is not proof of settlement."* Bank SMS/Gmail parsing can suffer delayed alerts, duplicate amounts, spoofed notifications, or UTR mismatches.
   - Safe integration requires orders to enter **`PENDING_VERIFICATION` / `MANUAL_REVIEW`** until an authorized Little Cuckoo admin verifies credit in the State Bank of India statement (`20202526387` / `SBIN0031882`).
4. **Daily Volume Cap Advisory:**
   - Upstream recommends **maximum 20 transactions/day per receiving UPI account** to reduce bank account freeze / P2P risk controls.
5. **Hosting Architecture Incompatibility with Vercel Serverless Only:**
   - Because `youpi-pg` relies on persistent Node `>=24.22.1` + SQLite WAL + background outbox polling + optional headless Chrome/Android observers, it **cannot run inside Vercel Next.js serverless routes**. It would require deploying `youpi-pg` on a dedicated VPS/Render instance (`YOUPI_API_URL`), then integrating Little Cuckoo via signed REST + webhooks.
6. **Card / NetBanking Claims Warning:**
   - Per Prompt Rule #30: Little Cuckoo MUST NOT display Debit Card / Credit Card / NetBanking icons under YouPI PG because YouPI PG only handles UPI / Manual UPI / POS till cash.

---

## 3. Existing Checkout Vulnerability Found in Little Cuckoo

During Phase 1 discovery (`src/app/checkout/page.tsx` & `src/app/api/checkout/route.ts`), we uncovered a critical bug:
- `checkout/page.tsx` skips `/api/payment/razorpay` and `/api/payment/verify`, calling `/api/checkout` directly.
- `/api/checkout` sets `status: 'CONFIRMED'` and `paymentStatus: 'PAID'` for `RAZORPAY` orders **without any payment verification**, and `/api/payment/verify` falls back to `verified = true` when `RAZORPAY_KEY_SECRET` is unset.

This MUST be locked down in Gate 5 so online orders stay `PENDING` / `AWAITING_PAYMENT` until verified cryptographically or reconciled by an admin.

---

## 4. Decision Options at GATE 4 (Owner Approval Required)

**Status: BLOCKED PENDING OWNER DECISION** — No `youpi-pg/YouPI-PG` code has been installed.

Please confirm one of the following paths before Gate 5 proceeds:

- **Option A (Recommended for Zero-Risk Launch):** Do **NOT** use YouPI PG for live automated payments. Use an **RBI-authorized aggregator (Razorpay or Cashfree)** in verified Sandbox + Live mode for Cards/UPI/NetBanking, plus Cash on Delivery (COD) and WhatsApp Ordering.
- **Option B (Hybrid Manual UPI + Controlled YouPI PG Integration):** If you still want YouPI PG integrated as an **optional self-hosted UPI / Manual UPI UTR verification channel** alongside COD & WhatsApp (or after you host `youpi-pg` on a separate VPS/Render URL and confirm commercial licensing with Zenuxs), confirm and supply:
  1. Hosting plan (`YOUPI_API_URL`) or confirmation to integrate ONLY the secure client/webhook bridge into Little Cuckoo (leaving orders in `PENDING_VERIFICATION` until bank reconciliation).
  2. Explicit confirmation accepting the upstream experimental/NPCI disclaimer.
