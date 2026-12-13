import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

// Simple in-memory sliding window rate limiter per IP (protects contact endpoint from spam bursts)
const submissionLog = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60_000 * 5; // 5 minutes
  const recent = (submissionLog.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 5) return false;
  recent.push(now);
  submissionLog.set(ip, recent);
  return true;
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    const body = await req.json();
    const { name, email, phone, subject, orderNumber, message, website } = body;

    // Honeypot trap: bots filling hidden `website` field are silently rejected
    if (website && String(website).trim().length > 0) {
      return NextResponse.json({ success: false, error: 'Spam detected' }, { status: 400 });
    }

    if (!checkRateLimit(ip)) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please wait a few minutes before sending another message.' },
        { status: 429 }
      );
    }

    if (!name || String(name).trim().length < 2) {
      return NextResponse.json({ success: false, error: 'Please enter your full name.' }, { status: 400 });
    }

    const emailNormalized = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalized)) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
    }

    if (!subject || String(subject).trim().length < 2) {
      return NextResponse.json({ success: false, error: 'Please select or enter a subject.' }, { status: 400 });
    }

    if (!message || String(message).trim().length < 10) {
      return NextResponse.json({ success: false, error: 'Please provide at least 10 characters in your message.' }, { status: 400 });
    }

    const enquiry = await prisma.contactEnquiry.create({
      data: {
        name: String(name).trim(),
        email: emailNormalized,
        phone: phone ? String(phone).trim() : null,
        subject: String(subject).trim(),
        orderNumber: orderNumber ? String(orderNumber).trim() : null,
        message: String(message).trim(),
        status: 'PENDING',
        ipAddress: ip,
      },
    });

    // Optional transactional email alert via Resend if configured on server
    let emailDispatched = false;
    if (process.env.RESEND_API_KEY && process.env.SUPPORT_NOTIFICATION_EMAIL) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL || 'Little Cuckoo Support <onboarding@resend.dev>',
            to: [process.env.SUPPORT_NOTIFICATION_EMAIL],
            subject: `[Little Cuckoo Enquiry] ${enquiry.subject} — ${enquiry.name}`,
            text: `Name: ${enquiry.name}\nEmail: ${enquiry.email}\nPhone: ${enquiry.phone || 'N/A'}\nOrder #: ${enquiry.orderNumber || 'N/A'}\n\nMessage:\n${enquiry.message}`,
          }),
        });
        emailDispatched = res.ok;
      } catch {
        emailDispatched = false;
      }
    }

    return NextResponse.json({
      success: true,
      enquiryId: enquiry.id,
      emailDispatched,
      message: 'Your inquiry has been saved. Our support team will respond shortly.',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Unable to submit enquiry right now.' },
      { status: 500 }
    );
  }
}
