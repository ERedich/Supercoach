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

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const t = await prisma.team.findUnique({ where: { id: params.id }, select: { id: true, name: true, sport: true } });
  if (!t) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(t);
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { name, sport } = await req.json().catch(() => ({}));
  const data: any = {};

  if (typeof name === 'string' && name.trim().length >= 2) data.name = name.trim();
  if (typeof sport === 'string') {
    const s = sport.toLowerCase();
    if ((allowedSports as readonly string[]).includes(s)) data.sport = s as Sport;
  }

  if (!Object.keys(data).length) return NextResponse.json({ error: 'No valid fields' }, { status: 400 });

  const t = await prisma.team.update({
    where: { id: params.id },
    data,
    select: { id: true, name: true, sport: true }
  });
  return NextResponse.json(t);
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  await prisma.team.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
