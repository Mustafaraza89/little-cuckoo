import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { signToken, hashPassword } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { accessToken } = await req.json();
    if (!accessToken || !supabase) {
      return NextResponse.json({ success: false, error: 'OAuth access token missing' }, { status: 400 });
    }

    // Verify token directly against Supabase Auth server (never trust raw email from client)
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error || !data?.user?.email) {
      return NextResponse.json({ success: false, error: 'Unable to verify Google/Supabase session' }, { status: 401 });
    }

    const email = data.user.email.toLowerCase().trim();
    const displayName =
      (data.user.user_metadata?.full_name as string) ||
      (data.user.user_metadata?.name as string) ||
      email.split('@')[0];

    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      const randomPass = await hashPassword(`${Date.now()}-${Math.random()}`);
      user = await prisma.user.create({
        data: {
          email,
          name: displayName,
          passwordHash: randomPass,
          role: 'CUSTOMER', // Strictly CUSTOMER — Google OAuth never elevates to ADMIN
          isActive: true,
          emailVerified: true,
        },
      });
    } else if (!user.isActive || !user.emailVerified) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { isActive: true, emailVerified: true },
      });
    }

    // Never elevate role on login; issue customer-safe app session cookie
    const token = signToken({
      userId: user.id,
      email: user.email || email,
      role: user.role === 'CUSTOMER' ? 'CUSTOMER' : 'CUSTOMER', // Force CUSTOMER context for OAuth login
      name: user.name,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: 'CUSTOMER',
      },
    });

    response.cookies.set('cuckoo_auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
