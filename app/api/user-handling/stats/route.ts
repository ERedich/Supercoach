import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

export async function GET(req: Request) {
  const session = await getIronSession<{ user?: { id: string } }>(cookies(), sessionOptions);
  if (!session.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');
  if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 });

  const parts = await prisma.participation.findMany({
    where: { userId, status: 'yes' },
    select: { event: { select: { type: true } } },
  });

  const result = {
    attendedTotal: parts.length,
    trainings: parts.filter(p => p.event.type === 'training').length,
    gamedays: parts.filter(p => p.event.type === 'game').length,
    otherEvents: parts.filter(p => p.event.type === 'meeting').length,
  };

  return NextResponse.json(result);
}
