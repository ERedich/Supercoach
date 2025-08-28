export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

export async function GET() {
  const session = await getIronSession<any>(cookies(), sessionOptions);
  const sessionUserId =
    session?.user?.id ??
    session?.userId ??
    (typeof session?.user === 'string' ? session.user : null);

  const me = sessionUserId
    ? await prisma.user.findUnique({
        where: { id: sessionUserId },
        select: { id: true, email: true, isAdmin: true },
      })
    : null;

  return NextResponse.json({
    sessionShape: Object.keys(session || {}),
    sessionUserId,
    me,
  });
}
