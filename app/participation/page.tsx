'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
export default function Participation(){
  const [upcoming, setUpcoming] = useState<any[]>([]);
  const [parts, setParts] = useState<any[]>([]);
  useEffect(()=>{ (async()=>{
    const e = await fetch('/api/events/upcoming'); if(e.ok){ const evs = await e.json(); setUpcoming(evs);
      if(evs.length){ const ids = evs.map((x:any)=>x.id).join(','); const p = await fetch(`/api/participations?eventIds=${ids}`); if(p.ok) setParts(await p.json()); }
    } })(); }, []);
  const counts = useMemo(()=>{ const c: Record<string,{yes:number,no:number,maybe:number}> = {};
    for(const p of parts){ c[p.eventId] ||= {yes:0,no:0,maybe:0}; if(p.status==='yes') c[p.eventId].yes++; if(p.status==='no') c[p.eventId].no++; if(p.status==='maybe') c[p.eventId].maybe++; }
    return c; }, [parts]);
  return (<div><h1 className="text-2xl font-bold mb-4">Participation</h1>
    <div className="space-y-2">
      {upcoming.map((e:any)=> (<Link className="block border rounded p-3 hover:bg-gray-50" href={`/events/${e.id}`} key={e.id}>
        <div className="flex items-center justify-between">
          <div className="font-semibold">{e.type} · {new Date(e.startsAt).toLocaleString()}</div>
          <div className="text-sm text-gray-600">✅ {counts[e.id]?.yes || 0} · ❔ {counts[e.id]?.maybe || 0} · ❌ {counts[e.id]?.no || 0}</div>
        </div></Link>))}
    </div></div>);}
