import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';
export async function GET(req:Request){ const s = await getIronSession(cookies(), sessionOptions); if(!s.user) return NextResponse.json(null); const { searchParams } = new URL(req.url); const eventId = searchParams.get('eventId')!; if(!eventId) return NextResponse.json(null); const row = await prisma.participation.findUnique({ where:{ eventId_userId: { eventId, userId: s.user.id } } }); return NextResponse.json(row); }
export async function POST(req:Request){ const s = await getIronSession(cookies(), sessionOptions); if(!s.user) return NextResponse.json({error:'Unauthorized'},{status:401}); const { eventId, status, comment } = await req.json(); const row = await prisma.participation.upsert({ where:{ eventId_userId:{ eventId, userId: s.user.id } }, update:{ status, comment }, create:{ eventId, userId: s.user.id, status, comment } }); return NextResponse.json(row); }
