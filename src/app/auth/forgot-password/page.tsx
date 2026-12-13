'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const normalized = email.trim().toLowerCase();
      if (!normalized) throw new Error('Please enter your registered email address.');

      if (!isSupabaseConfigured || !supabase) {
        throw new Error(
          'Password recovery email requires Supabase SMTP delivery configuration. Please contact support or configure SMTP in Supabase.'
        );
      }

      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(normalized, {
        redirectTo: `${origin}/auth/reset-password`,
      });

      if (resetErr) throw resetErr;
      setSent(true);
    } catch (err: any) {
      setError(err.message || 'Could not send recovery email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16 sm:py-24 space-y-6">
      <div className="text-center space-y-2">
        <span className="text-xs font-bold text-strawberry-500 uppercase tracking-widest">
          Account Recovery
        </span>
        <h1 className="font-serif text-3xl text-charcoal-700">Forgot Password</h1>
        <p className="text-xs text-cocoa-500">
          Enter your registered email address to receive a secure password reset link.
        </p>
      </div>

      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-cocoa-500/10 shadow-soft space-y-5">
        {sent ? (
          <div className="text-center space-y-4 py-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-lg text-charcoal-700">Recovery Link Sent</h2>
            <p className="text-xs text-cocoa-500 leading-relaxed">
              If an account exists for <strong>{email}</strong>, a recovery email has been dispatched via Supabase Auth. Check your inbox and spam folder.
            </p>
            <Link
              href="/auth/login"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-strawberry-600 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Login</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-charcoal-700 mb-1">Registered Email *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-cocoa-300 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-cocoa-500/20 text-xs text-charcoal-700 focus:outline-none focus:border-strawberry-400"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-strawberry-400 hover:bg-strawberry-500 disabled:opacity-50 text-white font-bold text-xs shadow-pill flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{loading ? 'Sending Link...' : 'Send Recovery Link'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-cocoa-500/10 text-center text-xs text-cocoa-500">
          <Link href="/auth/login" className="font-bold text-charcoal-700 hover:text-strawberry-600">
            ← Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
