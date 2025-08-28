export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import * as bcrypt from 'bcryptjs';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

type GuardOk = { userId: string };
type GuardFail = { error: string; status: number };

async function requireAdmin(): Promise<GuardOk | GuardFail> {
  const session = await getIronSession<any>(cookies(), sessionOptions);
  const userId =
    session?.user?.id ??
    session?.userId ??
    (typeof session?.user === 'string' ? session.user : null);

  if (!userId) return { error: 'Unauthorized', status: 401 };

  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: { isAdmin: true },
  });
  if (!me || !me.isAdmin) return { error: 'Forbidden', status: 403 };

  return { userId };
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const guard = await requireAdmin();
  if ('error' in guard) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const user = await prisma.user.findUnique({
    where: { id: params.id },
    select: {
      id: true, email: true,
      firstName: true, lastName: true, birthdate: true,
      address: true, remarks: true, jerseyNr: true,
      zipCode: true, city: true, isAdmin: true,
    }
  });
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(user);
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const guard = await requireAdmin();
  if ('error' in guard) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const body = await req.json().catch(() => ({}));
  const {
    email, password,
    firstName, lastName, birthdate, address, remarks, jerseyNr, zipCode, city, isAdmin,
  } = body || {};

  const data: any = {
    firstName: typeof firstName === 'string' || firstName === null ? firstName : undefined,
    lastName: typeof lastName === 'string' || lastName === null ? lastName : undefined,
    address: typeof address === 'string' || address === null ? address : undefined,
    remarks: typeof remarks === 'string' || remarks === null ? remarks : undefined,
    jerseyNr: typeof jerseyNr === 'string' || jerseyNr === null ? jerseyNr : undefined,
    zipCode: typeof zipCode === 'string' || zipCode === null ? zipCode : undefined,
    city: typeof city === 'string' || city === null ? city : undefined,
  };

  if (typeof email === 'string' && email.length) data.email = email;
  if (birthdate !== undefined) data.birthdate = birthdate ? new Date(birthdate) : null;
  if (typeof password === 'string' && password.length) data.passwordHash = await bcrypt.hash(password, 10);

  if (typeof isAdmin === 'boolean') {
    if (params.id === guard.userId && isAdmin === false) {
      return NextResponse.json({ error: 'You cannot remove your own admin rights.' }, { status: 400 });
    }
    data.isAdmin = isAdmin;
  }

  const updated = await prisma.user.update({
    where: { id: params.id },
    data,
    select: { id: true }
  });

  return NextResponse.json({ ok: true, id: updated.id });
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const guard = await requireAdmin();
  if ('error' in guard) return NextResponse.json({ error: guard.error }, { status: guard.status });

  if (guard.userId === params.id) {
    return NextResponse.json({ error: 'You cannot delete your own account.' }, { status: 400 });
  }

  await prisma.user.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
