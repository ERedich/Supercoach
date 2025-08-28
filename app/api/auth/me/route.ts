import { NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';
export async function GET(){ const s = await getIronSession(cookies(), sessionOptions); if(!s.user) return NextResponse.json({error:'Unauthorized'},{status:401}); return NextResponse.json(s.user); }
