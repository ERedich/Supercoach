'use client';
import { useEffect, useState } from 'react';
export default function Account() {
  const [me, setMe] = useState<any>(null);
  useEffect(()=>{ (async()=>{ const r = await fetch('/api/auth/me'); if (r.ok) setMe(await r.json()); })(); }, []);
  async function logout(){ await fetch('/api/auth/logout',{method:'POST'}); location.href='/' }
  return (<div><h1 className="text-2xl font-bold mb-4">Account</h1>{me ? (<div className="space-y-2"><div>Email: {me.email}</div><div>Name: {me.name || '-'}</div><button className="bg-gray-800 text-white rounded px-3 py-2" onClick={logout}>Sign out</button></div>) : (<p>Not signed in.</p>)}</div>);
}
