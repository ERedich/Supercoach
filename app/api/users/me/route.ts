import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

export async function GET() {
  const session = await getIronSession<{ user?: any }>(cookies(), sessionOptions);
  if (!session.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true, email: true,
      firstName: true, lastName: true, birthdate: true,
      address: true, remarks: true, jerseyNr: true,
      zipCode: true, city: true, isAdmin: true,
    },
  });
  return NextResponse.json(user);
}

export async function PATCH(req: Request) {
  const session = await getIronSession<{ user?: any }>(cookies(), sessionOptions);
  if (!session.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { firstName, lastName, birthdate, address, remarks, jerseyNr, zipCode, city } = body;

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      firstName, lastName,
      birthdate: birthdate ? new Date(birthdate) : null,
      address, remarks, jerseyNr, zipCode, city,
    },
    select: {
      id: true, email: true,
      firstName: true, lastName: true, birthdate: true,
      address: true, remarks: true, jerseyNr: true,
      zipCode: true, city: true, isAdmin: true,
    },
  });
  return NextResponse.json(user);
}
