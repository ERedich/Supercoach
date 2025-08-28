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

  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: { isAdmin: true },
  });
  if (!me || !me.isAdmin) return null;
  return true;
}

export async function POST(req: Request) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { userId, role } = await req.json();
  if (!userId || !role) return NextResponse.json({ error: 'Missing userId/role' }, { status: 400 });

  const demoTeamId = process.env.DEMO_TEAM_ID || '000000000000000000000000';

  await prisma.teamMembership.upsert({
    where: { teamId_userId: { teamId: demoTeamId, userId } },
    update: { role },
    create: { teamId: demoTeamId, userId, role },
  });

  return NextResponse.json({ ok: true });
}
