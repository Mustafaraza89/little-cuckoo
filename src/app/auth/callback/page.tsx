'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { trackGaEvent } from '@/lib/analytics';

function AuthCallbackHandler() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState('');

  useEffect(() => {
    async function finalizeOAuth() {
      try {
        if (!supabase) {
          throw new Error('Supabase Auth is not configured.');
        }

        const code = searchParams.get('code');
        if (code) {
          const { error: exchErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchErr) throw exchErr;
        }

        const { data: sessionData, error: sessErr } = await supabase.auth.getSession();
        if (sessErr || !sessionData.session?.access_token) {
          throw new Error('Google sign-in session cancelled or expired.');
        }

        const syncRes = await fetch('/api/auth/oauth-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken: sessionData.session.access_token }),
        });

        const syncJson = await syncRes.json();
        if (!syncRes.ok || !syncJson.success) {
          throw new Error(syncJson.error || 'Could not synchronize parent profile.');
        }

        trackGaEvent('login', { method: 'google' });
        const nextPath = searchParams.get('next') || '/account';
        router.replace(nextPath.startsWith('/admin') ? '/account' : nextPath);
      } catch (err: any) {
        setError(err.message || 'Authentication failed.');
      }
    }

    finalizeOAuth();
  }, [router, searchParams]);

  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="font-serif text-2xl text-charcoal-700">Sign-In Interrupted</h1>
        <p className="text-xs text-cocoa-500">{error}</p>
        <Link
          href="/auth/login"
          className="inline-block py-2.5 px-6 rounded-full bg-strawberry-400 text-white text-xs font-bold shadow-pill"
        >
          Back to Login
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-24 text-center space-y-4">
      <RefreshCw className="w-8 h-8 text-strawberry-400 animate-spin mx-auto" />
      <h1 className="font-serif text-xl text-charcoal-700">Completing Secure Sign-In...</h1>
      <p className="text-xs text-cocoa-500">Connecting your verified parent account.</p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-md mx-auto px-4 py-24 text-center">
          <RefreshCw className="w-8 h-8 text-strawberry-400 animate-spin mx-auto" />
        </div>
      }
    >
      <AuthCallbackHandler />
    </Suspense>
  );
}
