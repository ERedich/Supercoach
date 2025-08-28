'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
export default function Calendar(){
  const [events, setEvents] = useState<any[]>([]);
  async function load(){ const r=await fetch('/api/events'); if(r.ok) setEvents(await r.json()); }
  useEffect(()=>{ load(); }, []);
  return (<div><h1 className="text-2xl font-bold mb-4">Team Calendar</h1>
    <div className="flex justify-between items-center mb-4">
      <a href="/api/ics/demo" className="underline text-sky-700">Subscribe (ICS)</a>
      <Link href="/events/new" className="px-3 py-2 rounded bg-sky-600 text-white">New event</Link>
    </div>
    <div className="space-y-2">
      {events.map(e=> (<Link className="block border rounded p-3 hover:bg-gray-50" href={`/events/${e.id}`} key={e.id}>
        <div className="flex items-center justify-between"><div className="font-semibold">{e.type} · {new Date(e.startsAt).toLocaleString()}</div><div className="text-sm text-gray-600">{e.location || ''}</div></div>
        {e.notes && <div className="text-sm text-gray-700 mt-1">{e.notes}</div>}
      </Link>))}
      {events.length===0 && <p className="text-gray-600">No events yet.</p>}
    </div></div>);}
