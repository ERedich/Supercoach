'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
export default function EventDetail(){
  const params = useParams(); const id = (params?.id ?? '') as string;
  const [event, setEvent] = useState<any>(null);
  const [status, setStatus] = useState<'yes'|'no'|'maybe'>('maybe');
  const [comment, setComment] = useState('');
  useEffect(()=>{ (async()=>{
    const e = await fetch(`/api/events/${id}`); if(e.ok) setEvent(await e.json());
    const p = await fetch(`/api/participations/me?eventId=${id}`); if(p.ok){ const row = await p.json(); if(row){ setStatus(row.status); setComment(row.comment || ''); } }
  })(); }, [id]);
  async function save(){ await fetch('/api/participations/me',{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ eventId:id, status, comment }) }); alert('Saved'); }
  if(!event) return <p>Loading…</p>;
  return (<div><h1 className="text-2xl font-bold mb-1">{event.type} · {new Date(event.startsAt).toLocaleString()}</h1>
    <p className="text-gray-600 mb-4">{event.location || ''}</p>
    {event.notes && <p className="mb-6">{event.notes}</p>}
    <div className="border rounded p-4 max-w-xl">
      <h2 className="font-semibold mb-2">Your participation</h2>
      <div className="flex gap-3 mb-2">
        <label className="flex items-center gap-1"><input type="radio" name="status" value="yes" checked={status==='yes'} onChange={()=>setStatus('yes')} /> Yes</label>
        <label className="flex items-center gap-1"><input type="radio" name="status" value="maybe" checked={status==='maybe'} onChange={()=>setStatus('maybe')} /> Maybe</label>
        <label className="flex items-center gap-1"><input type="radio" name="status" value="no" checked={status==='no'} onChange={()=>setStatus('no')} /> No</label>
      </div>
      <textarea className="w-full border rounded p-2" rows={2} placeholder="Comment (e.g., running late)" value={comment} onChange={e=>setComment(e.target.value)}></textarea>
      <button className="mt-2 px-3 py-2 rounded bg-sky-600 text-white" onClick={save}>Save</button>
    </div></div>);}
