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

export async function GET() {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const users = await prisma.user.findMany({
    select: {
      id: true, email: true, firstName: true, lastName: true, jerseyNr: true, isAdmin: true,
      memberships: { include: { team: { select: { id: true, name: true, sport: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const rows = users.map(u => ({
    id: u.id,
    email: u.email,
    name: [u.firstName, u.lastName].filter(Boolean).join(' ') || null,
    jerseyNr: u.jerseyNr ?? null,
    isAdmin: u.isAdmin,
    teams: u.memberships.map(m => m.team),
  }));

  return NextResponse.json(rows);
}
