'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export default function NewEvent(){
  const router = useRouter();
  const [type, setType] = useState<'training'|'game'|'meeting'>('training');
  const [starts, setStarts] = useState(new Date(Date.now()+3600_000).toISOString().slice(0,16));
  const [ends, setEnds] = useState(new Date(Date.now()+7200_000).toISOString().slice(0,16));
  const [location, setLocation] = useState(''); const [notes, setNotes] = useState('');
  async function save(){
    const payload = { type, startsAt: new Date(starts).toISOString(), endsAt: new Date(ends).toISOString(), location, notes };
    const r = await fetch('/api/events', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    if(r.ok) router.push('/calendar');
  }
  return (<div><h1 className="text-2xl font-bold mb-4">Create Event</h1>
    <div className="grid gap-2 max-w-xl">
      <label className="text-sm">Type</label>
      <select value={type} onChange={e=>setType(e.target.value as any)} className="border rounded px-3 py-2">
        <option value="training">Training</option><option value="game">Gameday</option><option value="meeting">Meeting</option>
      </select>
      <label className="text-sm">Starts</label>
      <input type="datetime-local" value={starts} onChange={e=>setStarts(e.target.value)} className="border rounded px-3 py-2" />
      <label className="text-sm">Ends</label>
      <input type="datetime-local" value={ends} onChange={e=>setEnds(e.target.value)} className="border rounded px-3 py-2" />
      <label className="text-sm">Location</label>
      <input value={location} onChange={e=>setLocation(e.target.value)} className="border rounded px-3 py-2" />
      <label className="text-sm">Notes</label>
      <textarea value={notes} onChange={e=>setNotes(e.target.value)} className="border rounded px-3 py-2"></textarea>
      <button onClick={save} className="bg-sky-600 text-white rounded px-3 py-2 mt-2 w-fit">Save</button>
    </div></div>);}
