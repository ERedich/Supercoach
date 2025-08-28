import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
export async function GET(){ const demoTeamId = process.env.DEMO_TEAM_ID || '000000000000000000000000'; const events = await prisma.event.findMany({ where:{ teamId: demoTeamId }, orderBy:{ startsAt:'asc' } }); return NextResponse.json(events); }
export async function POST(req:Request){ const demoTeamId = process.env.DEMO_TEAM_ID || '000000000000000000000000'; const { type, startsAt, endsAt, location, notes } = await req.json(); const ev = await prisma.event.create({ data:{ teamId: demoTeamId, type, startsAt:new Date(startsAt), endsAt:new Date(endsAt), location, notes } }); return NextResponse.json({ id: ev.id }); }
