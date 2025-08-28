export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

const allowedSports = ['handball', 'football', 'soccer'] as const;
type Sport = typeof allowedSports[number];

async function requireAdmin() {
  const session = await getIronSession<any>(cookies(), sessionOptions);
  const userId =
    session?.user?.id ??
    session?.userId ??
    (typeof session?.user === 'string' ? session.user : null);
  if (!userId) return null;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  return me?.isAdmin ? true : null;
}

export async function GET(req: Request) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const sport = (searchParams.get('sport') || '').trim().toLowerCase();
  const limitParam = Number(searchParams.get('limit'));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(50, Math.floor(limitParam)) : 20;

  const where: any = {};
  if (q) where.name = { contains: q, mode: 'insensitive' as const };
  if (sport && (allowedSports as readonly string[]).includes(sport)) where.sport = sport as Sport;

  const teams = await prisma.team.findMany({
    where: Object.keys(where).length ? where : undefined,
    select: { id: true, name: true, sport: true },
    orderBy: [{ name: 'asc' }],
    take: limit,
  });
  return NextResponse.json(teams);
}

export async function POST(req: Request) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { name, sport } = await req.json().catch(() => ({}));
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return NextResponse.json({ error: 'Name too short' }, { status: 400 });
  }
  const s = String(sport || '').toLowerCase();
  if (!(allowedSports as readonly string[]).includes(s)) {
    return NextResponse.json({ error: 'Invalid sport. Use handball, football, or soccer.' }, { status: 400 });
  }

  const t = await prisma.team.create({
    data: { name: name.trim(), sport: s as Sport },
    select: { id: true, name: true, sport: true },
  });
  return NextResponse.json(t, { status: 201 });
}
