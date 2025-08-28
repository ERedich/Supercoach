import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
export async function GET(){ const demoTeamId = process.env.DEMO_TEAM_ID || '000000000000000000000000'; const now = new Date(); const events = await prisma.event.findMany({ where:{ teamId: demoTeamId, startsAt:{ gte: now } }, orderBy:{ startsAt:'asc' }, take:50 }); return NextResponse.json(events); }
