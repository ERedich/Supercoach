import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
export async function GET(req:Request){ const { searchParams } = new URL(req.url); const ids = (searchParams.get('eventIds') || '').split(',').filter(Boolean); if(!ids.length) return NextResponse.json([]); const rows = await prisma.participation.findMany({ where:{ eventId:{ in: ids } }, select:{ eventId:true, status:true } }); return NextResponse.json(rows); }
