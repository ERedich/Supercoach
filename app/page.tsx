export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { sessionOptions } from '@/lib/session';
import { prisma } from '@/lib/prisma';

function fmt(dt: Date) {
  try {
    return new Intl.DateTimeFormat('de-DE', {
      timeZone: 'Europe/Berlin',
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
  } catch {
    return String(dt);
  }
}

export default async function Home() {
  const session = await getIronSession<any>(cookies(), sessionOptions);
  const userId =
    session?.user?.id ??
    session?.userId ??
    (typeof session?.user === 'string' ? session.user : null);

  // Logged out -> empty home (as requested)
  if (!userId) {
    return <div className="max-w-5xl mx-auto" />;
  }

  // Find the user's teams
  const memberships = await prisma.teamMembership.findMany({
    where: { userId },
    select: { teamId: true },
  });
  const teamIds = memberships.map(m => m.teamId);

  let events: any[] = [];
  if (teamIds.length) {
    events = await prisma.event.findMany({
      where: {
        teamId: { in: teamIds },
        startsAt: { gte: new Date() },
      },
      select: {
        id: true,
        type: true,
        startsAt: true,
        endsAt: true,
        location: true,
        team: { select: { name: true } },
        participations: { where: { userId }, select: { status: true } },
      },
      orderBy: { startsAt: 'asc' },
      take: 10,
    });
  }

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">Upcoming</h1>

      <div className="grid gap-4">
        {events.length === 0 ? (
          <div className="text-gray-600">No upcoming events.</div>
        ) : (
          events.map((e) => (
            <div key={e.id} className="border rounded-xl p-3 flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-600">{e.team?.name ?? ''}</div>
                <div className="font-medium capitalize">{e.type}</div>
                <div className="text-sm">
                  {fmt(e.startsAt)}
                  {e.endsAt ? ` – ${fmt(e.endsAt)}` : ''}
                  {e.location ? ` • ${e.location}` : ''}
                </div>
              </div>
              <div>
                <span className="text-xs rounded px-2 py-1 bg-gray-100">
                  {e.participations?.[0]?.status ?? 'maybe'}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-2">Your team stats</h2>
        <div className="border rounded-xl p-4 text-gray-600">
          Coming soon.
        </div>
      </div>
    </div>
  );
}
