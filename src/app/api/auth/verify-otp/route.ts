import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { email, phone, token, method = 'email' } = await req.json();

    if (!token || token.length !== 6) {
      return NextResponse.json(
        { success: false, error: 'Valid 6-digit verification code required' },
        { status: 400 }
      );
    }

    if (!email && !phone) {
      return NextResponse.json(
        { success: false, error: 'Email or mobile number required' },
        { status: 400 }
      );
    }

    const allowDevBypass =
      process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_OTP_BYPASS === 'true';

    // 1. Verify OTP strictly via Supabase Auth (never accept fake codes in production)
    if (!isSupabaseConfigured || !supabase) {
      if (!allowDevBypass) {
        return NextResponse.json(
          { success: false, error: 'Email/SMS OTP provider not configured.' },
          { status: 503 }
        );
      }
    } else {
      if (method === 'phone' && phone) {
        const { error: supaErr } = await supabase.auth.verifyOtp({
          phone,
          token,
          type: 'sms',
        });
        if (supaErr) {
          return NextResponse.json(
            { success: false, error: supaErr.message || 'Invalid or expired mobile OTP code' },
            { status: 400 }
          );
        }
      } else if (email) {
        const { error: supaErr } = await supabase.auth.verifyOtp({
          email: email.toLowerCase().trim(),
          token,
          type: 'signup',
        });
        if (supaErr) {
          return NextResponse.json(
            { success: false, error: supaErr.message || 'Invalid or expired email OTP code' },
            { status: 400 }
          );
        }
      }
    }

    // 2. Mark user active / verified in database
    if (email) {
      await prisma.user.updateMany({
        where: { email: email.toLowerCase().trim() },
        data: { isActive: true, emailVerified: true },
      });
    }

    return NextResponse.json({
      success: true,
      verified: true,
      message: 'Account confirmed successfully. Please proceed to login.',
      email,
      phone,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
