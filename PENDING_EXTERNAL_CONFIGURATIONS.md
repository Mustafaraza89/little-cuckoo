# LITTLE CUCKOO — PENDING EXTERNAL CONFIGURATIONS

These integrations are **code complete** and **safely disabled / feature-flagged** until the brand owner obtains and approves external service credentials:

| Integration | Current Flag / Behavior | Required Owner Action to Activate |
| --- | --- | --- |
| **Razorpay Payment Gateway** | `RAZORPAY_ENABLED=false` (API returns `503 RAZORPAY_DISABLED`; hidden/disabled in checkout) | Supply `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, set `RAZORPAY_ENABLED=true`, and enable Razorpay in Admin → Store Settings → Payments. |
| **Google OAuth Sign-In** | `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false` (Google Sign-In button hidden) | Create Google Cloud OAuth Client ID/Secret, enable Google provider in Supabase Auth with exact Supabase callback URI, set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`. |
| **Google Analytics 4 (GA4)** | `GA_ENABLED=false`, `NEXT_PUBLIC_GA_MEASUREMENT_ID=` (script does not load) | Create GA4 Web Stream, add `G-XXXXXXXXXX` Measurement ID to Vercel env & Admin Settings, set `GA_ENABLED=true`. |
| **Production Transactional SMTP** | Code wired to Supabase Auth OTP / Recovery & Resend | Configure custom SMTP (e.g., Resend SMTP) in Supabase Authentication → SMTP Settings and test real inbox delivery. |
| **Supabase Account Migration & SQL Push** | Additive SQL ready (`002_unified_oms_razorpay.sql`) | Approve destination Supabase project & run SQL migration + `prisma db push` on `DIRECT_URL`. |
| **Google Search Console** | Verification meta tag ready in `Admin → Store Settings → Search Console` | Add Search Console meta verification token or DNS TXT record for production domain and submit `/sitemap.xml`. |
