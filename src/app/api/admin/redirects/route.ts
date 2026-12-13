import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const rules = await prisma.redirectRule.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ success: true, rules });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { sourcePath, destinationPath, statusCode = 301, notes } = await req.json();

    const cleanSource = `/${String(sourcePath || '').trim().replace(/^\/+/, '')}`;
    const cleanDest = String(destinationPath || '').trim();

    if (!sourcePath || !cleanDest) {
      return NextResponse.json({ success: false, error: 'Source and destination paths required' }, { status: 400 });
    }
    if (cleanSource === cleanDest) {
      return NextResponse.json({ success: false, error: 'Redirect loop blocked: source and destination match' }, { status: 400 });
    }

    const rule = await prisma.redirectRule.create({
      data: {
        sourcePath: cleanSource,
        destinationPath: cleanDest.startsWith('http') ? cleanDest : `/${cleanDest.replace(/^\/+/, '')}`,
        statusCode: statusCode === 308 ? 308 : 301,
        isActive: true,
        notes: notes || null,
      },
    });

    return NextResponse.json({ success: true, rule });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id, isActive } = await req.json();
    const updated = await prisma.redirectRule.update({
      where: { id },
      data: { isActive: Boolean(isActive) },
    });
    return NextResponse.json({ success: true, rule: updated });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const admin = requireAdmin(req);
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Redirect ID required' }, { status: 400 });
    }
    await prisma.redirectRule.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
