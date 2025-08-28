import './globals.css';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { sessionOptions } from '@/lib/session';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Supercoach',
  description: 'Team management for coaches and players',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getIronSession<any>(cookies(), sessionOptions);
  const userId =
    session?.user?.id ??
    session?.userId ??
    (typeof session?.user === 'string' ? session.user : null);

  const me = userId
    ? await prisma.user.findUnique({ where: { id: userId }, select: { email: true, isAdmin: true } })
    : null;

  return (
    <html lang="en" className="h-full">
      <body className="h-full min-h-screen flex flex-col bg-white text-slate-900">
        <header className="sticky top-0 z-10 border-b bg-white/90 backdrop-blur">
          <nav className="w-full px-4 py-3 flex gap-4 items-center">
            <Link href="/" className="font-semibold">Supercoach</Link>
            <Link href="/calendar" className="hover:underline">Calendar</Link>
            <Link href="/events/new" className="hover:underline">New Event</Link>
            <Link href="/team" className="hover:underline">Team</Link>

            <div className="ml-auto flex items-center gap-4">
              {me?.isAdmin && <Link href="/admin" className="hover:underline">Admin</Link>}
              {me?.email ? (
                <span className="text-sm text-gray-700">Signed in as {me.email}</span>
              ) : (
                <Link href="/login" className="text-sm underline">Login</Link>
              )}
            </div>
          </nav>
        </header>

        <main className="flex-1 w-full px-4 py-6">{children}</main>

        <footer className="border-t text-sm text-gray-600">
          <div className="w-full px-4 py-3">© Supercoach</div>
        </footer>
      </body>
    </html>
  );
}
