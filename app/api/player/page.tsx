'use client';
import { useEffect, useState } from 'react';

export default function Player() {
  const [profile, setProfile] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/users/me');
      if (res.ok) setProfile(await res.json());
    })();
  }, []);

  async function save() {
    setError(null);
    const res = await fetch('/api/users/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || 'Save failed');
    }
  }

  if (!profile) return <p>Loading…</p>;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Player Profile</h1>
      <div className="grid gap-2 max-w-xl">
        <label className="text-sm">First name</label>
        <input className="border rounded px-3 py-2"
               value={profile.firstName || ''} onChange={e=>setProfile({...profile, firstName:e.target.value})} />

        <label className="text-sm">Last name</label>
        <input className="border rounded px-3 py-2"
               value={profile.lastName || ''} onChange={e=>setProfile({...profile, lastName:e.target.value})} />

        <label className="text-sm">Birthdate</label>
        <input type="date" className="border rounded px-3 py-2"
               value={profile.birthdate?.slice(0,10) || ''} onChange={e=>setProfile({...profile, birthdate:e.target.value})} />

        <label className="text-sm">Address</label>
        <input className="border rounded px-3 py-2"
               value={profile.address || ''} onChange={e=>setProfile({...profile, address:e.target.value})} />

        <label className="text-sm">Jersey #</label>
        <input className="border rounded px-3 py-2"
               value={profile.jerseyNr || ''} onChange={e=>setProfile({...profile, jerseyNr:e.target.value})} />

        <label className="text-sm">Remarks</label>
        <textarea className="border rounded px-3 py-2"
               value={profile.remarks || ''} onChange={e=>setProfile({...profile, remarks:e.target.value})} />

        <button onClick={save} className="bg-sky-600 text-white rounded px-3 py-2 mt-2 w-fit">Save</button>
        {error && <p className="text-red-600 text-sm">{error}</p>}
      </div>
    </div>
  );
}
