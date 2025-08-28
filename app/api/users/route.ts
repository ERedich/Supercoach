import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import * as bcrypt from 'bcryptjs';

export async function GET() {
  const users = await prisma.user.findMany({
    select: {
      id: true, email: true,
      firstName: true, lastName: true, birthdate: true,
      address: true, remarks: true, jerseyNr: true,
      zipCode: true, city: true, isAdmin: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json(users);
}

export async function POST(req: Request) {
  const body = await req.json();
  const {
    email, password,
    firstName, lastName, birthdate, address, remarks, jerseyNr, zipCode, city, isAdmin,
  } = body;

  if (!email || !password) {
    return NextResponse.json({ error: 'Missing email or password' }, { status: 400 });
  }

  const hash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: hash,
      firstName, lastName,
      birthdate: birthdate ? new Date(birthdate) : null,
      address, remarks, jerseyNr, zipCode, city,
      isAdmin: !!isAdmin,
    },
    select: { id: true, email: true },
  });

  // Auto-assign to Demo Team as player
  const demoTeamId = process.env.DEMO_TEAM_ID || '000000000000000000000000';
  await prisma.teamMembership.create({
    data: { teamId: demoTeamId, userId: user.id, role: 'player' },
  });

  return NextResponse.json({ id: user.id });
}
