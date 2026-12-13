# LITTLE CUCKOO — GOOGLE LOGIN SETUP GUIDE

**Code Status:** **Google Login — Code Ready / Configuration Pending**  
**UI Behavior Until Activated:** `<GoogleSignInButton />` returns `null` when `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED !== 'true'`, ensuring customers never encounter a broken login button.

---

## Implemented Code Flow

1. `src/components/auth/GoogleSignInButton.tsx`: Initiates `supabase.auth.signInWithOAuth({ provider: 'google' })` only when `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.
2. `src/app/auth/callback/page.tsx`: Exchanges OAuth `code` for Supabase session and calls `POST /api/auth/oauth-sync`.
3. `src/app/api/auth/oauth-sync/route.ts`: Verifies the Supabase token server-side, matches/links existing customer by normalized email without duplicating accounts, updates `emailVerified: true`, and issues customer session cookie (`role: 'CUSTOMER'` — never auto-grants admin privileges).

## Owner Configuration Checklist (When Ready)

1. Open **Google Cloud Console** → Create/select project → Configure **OAuth Consent Screen** (App Name: `Little Cuckoo`).
2. Create **OAuth 2.0 Client ID** (Web application).
3. Under **Authorized JavaScript origins**, add your production domain (e.g. `https://little-cuckoo.vercel.app`) and `http://localhost:3000`.
4. Copy the exact callback URL directly from **Supabase Dashboard → Authentication → Providers → Google** (`https://<your-project-ref>.supabase.co/auth/v1/callback`) into **Authorized redirect URIs**.
5. Paste the Google **Client ID** and **Client Secret** inside **Supabase Dashboard → Authentication → Providers → Google** and save (never put Client Secret in `.env.local` or frontend code).
6. Under **Supabase Dashboard → Authentication → URL Configuration**, allow your Site URL and redirect URLs (`/auth/callback`).
7. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` in Vercel / `.env.local` and redeploy.
