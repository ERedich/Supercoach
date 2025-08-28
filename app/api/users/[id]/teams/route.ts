export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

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

  const mems = await prisma.teamMembership.findMany({
    where: { userId: params.id },
    select: { teamId: true, team: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ teamIds: mems.map(m => m.teamId), teams: mems.map(m => m.team) });
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const teamIds: string[] = Array.isArray(body?.teamIds) ? body.teamIds.filter((x: any) => typeof x === 'string') : [];

  // Fetch existing memberships
  const existing = await prisma.teamMembership.findMany({
    where: { userId: params.id },
    select: { teamId: true },
  });
  const existingIds = new Set(existing.map(e => e.teamId));
  const desiredIds = new Set(teamIds);

  // Remove memberships not in desired
  await prisma.teamMembership.deleteMany({
    where: { userId: params.id, NOT: { teamId: { in: teamIds.length ? teamIds : [''] } } },
  });

  // Add missing memberships (role defaults to player)
  const toAdd = teamIds.filter(id => !existingIds.has(id)).map(id => ({ userId: params.id, teamId: id, role: 'player' as const }));
  if (toAdd.length) {
    await prisma.teamMembership.createMany({ data: toAdd });
  }

  const mems = await prisma.teamMembership.findMany({
    where: { userId: params.id },
    select: { team: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ ok: true, teams: mems.map(m => m.team) });
}
