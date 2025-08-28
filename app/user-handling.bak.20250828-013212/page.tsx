'use client';
import { useEffect, useMemo, useState } from 'react';

type Row = {
  id: string;
  email: string;
  name: string | null;
  jerseyNr: string | null;
  role: 'coach' | 'player' | 'manager' | null;
};

export default function UserHandling() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState('');
  const [saving, setSaving] = useState<string | null>(null);
  const [form, setForm] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    birthdate: '',
    address: '',
    remarks: '',
    jerseyNr: '',
    zipCode: '',
    city: '',
  });

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [stats, setStats] = useState<any | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  async function load() {
    const res = await fetch('/api/user-handling/users');
    if (res.ok) {
      const list = await res.json();
      setRows(list);
      if (!selectedUserId && list.length) {
        setSelectedUserId(list[0].id);
      }
    }
  }
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!selectedUserId) { setStats(null); return; }
    setStatsLoading(true);
    fetch(`/api/user-handling/stats?userId=${selectedUserId}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => setStats(d))
      .finally(() => setStatsLoading(false));
  }, [selectedUserId]);

  const visible = useMemo(() => {
    const q = filter.toLowerCase();
    return rows.filter(r =>
      !q ||
      r.email.toLowerCase().includes(q) ||
      (r.name ?? '').toLowerCase().includes(q) ||
      (r.jerseyNr ?? '').toLowerCase().includes(q)
    );
  }, [rows, filter]);

  async function createUser() {
    const payload = { ...form };
    if (!payload.email || !payload.password) {
      alert('Email and password are required.');
      return;
    }
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error || 'Failed to create user');
      return;
    }
    setForm({
      email: '', password: '',
      firstName: '', lastName: '', birthdate: '',
      address: '', remarks: '', jerseyNr: '',
      zipCode: '', city: '',
    });
    await load();
  }

  async function setRole(userId: string, role: 'coach' | 'player' | 'manager') {
    try {
      setSaving(userId);
      const res = await fetch('/api/user-handling/set-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role }),
      });
      if (!res.ok) {
        const d = await res.json().catch(()=>({}));
        alert(d.error || 'Unable to change role');
        return;
      }
      setRows(prev => prev.map(r => r.id === userId ? { ...r, role } : r));
    } finally {
      setSaving(null);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">User Handling</h1>

      <div className="border rounded-xl p-4 mb-6">
        <h2 className="font-semibold mb-3">Create new user</h2>
        <div className="grid gap-2 md:grid-cols-2">
          <input className="border rounded px-3 py-2" placeholder="Email *"
                 value={form.email} onChange={e=>setForm({...form, email:e.target.value})}/>
          <input className="border rounded px-3 py-2" placeholder="Password *" type="password"
                 value={form.password} onChange={e=>setForm({...form, password:e.target.value})}/>
          <input className="border rounded px-3 py-2" placeholder="First name"
                 value={form.firstName} onChange={e=>setForm({...form, firstName:e.target.value})}/>
          <input className="border rounded px-3 py-2" placeholder="Last name"
                 value={form.lastName} onChange={e=>setForm({...form, lastName:e.target.value})}/>
          <input className="border rounded px-3 py-2" type="date" placeholder="Birthdate"
                 value={form.birthdate} onChange={e=>setForm({...form, birthdate:e.target.value})}/>
          <input className="border rounded px-3 py-2" placeholder="Jersey #"
                 value={form.jerseyNr} onChange={e=>setForm({...form, jerseyNr:e.target.value})}/>
          <input className="border rounded px-3 py-2 md:col-span-2" placeholder="Address"
                 value={form.address} onChange={e=>setForm({...form, address:e.target.value})}/>
          <input className="border rounded px-3 py-2" placeholder="Zip code"
                 value={form.zipCode} onChange={e=>setForm({...form, zipCode:e.target.value})}/>
          <input className="border rounded px-3 py-2" placeholder="City"
                 value={form.city} onChange={e=>setForm({...form, city:e.target.value})}/>
          <textarea className="border rounded px-3 py-2 md:col-span-2" placeholder="Remarks"
                 value={form.remarks} onChange={e=>setForm({...form, remarks:e.target.value})}/>
        </div>
        <button className="mt-3 px-3 py-2 rounded bg-sky-600 text-white" onClick={createUser}>Create</button>
        <p className="text-xs text-gray-500 mt-2">
          New users are auto-added to the Demo Team as <b>player</b>. You can change their role below.
        </p>
      </div>

      <div className="flex items-center gap-3 mb-3">
        <input className="border rounded px-3 py-2" placeholder="Search name / email / jerseyâ€¦"
               value={filter} onChange={e=>setFilter(e.target.value)} />
        <button className="px-3 py-2 rounded bg-gray-100" onClick={load}>Reload</button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border rounded-xl overflow-hidden">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-2">Name</th>
              <th className="p-2">Email</th>
              <th className="p-2">Jersey</th>
              <th className="p-2">Role</th>
              <th className="p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? rows.filter(r => {
              const q = filter.toLowerCase();
              return !q || r.email.toLowerCase().includes(q) ||
                (r.name ?? '').toLowerCase().includes(q) ||
                (r.jerseyNr ?? '').toLowerCase().includes(q);
            }).map(u => (
              <tr className={`border-t cursor-pointer ${u.id===selectedUserId ? 'bg-sky-50' : ''}`}
                  key={u.id}
                  onClick={() => setSelectedUserId(u.id)}>
                <td className="p-2">{u.name || 'â€”'}</td>
                <td className="p-2">{u.email}</td>
                <td className="p-2">{u.jerseyNr || 'â€”'}</td>
                <td className="p-2">
                  <span className="inline-block px-2 py-1 rounded bg-gray-100 text-sm">{u.role ?? 'â€”'}</span>
                </td>
                <td className="p-2">
                  <div className="flex flex-wrap gap-2">
                    {(['coach','manager','player'] as const).map(r => (
                      <button key={r}
                        disabled={u.role === r}
                        onClick={() => fetch('/api/user-handling/set-role', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ userId: u.id, role: r }),
                        }).then(res => res.ok && setRows(prev => prev.map(rr => rr.id === u.id ? { ...rr, role: r } : rr)))}
                        className={`px-2 py-1 rounded border text-sm ${u.role === r ? 'bg-sky-600 text-white border-sky-600' : 'bg-white hover:bg-gray-50'}`}>
                        {r}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            )) : (
              <tr><td className="p-3 text-gray-600" colSpan={5}>No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 border rounded-xl p-4">
        <h3 className="font-semibold mb-2">Attendance stats</h3>
        {!selectedUserId ? (
          <p className="text-gray-600">Select a user row above to view their stats.</p>
        ) : !stats ? (
          <p className="text-gray-600">Loadingâ€¦</p>
        ) : (
          <ul className="list-disc ml-6">
            <li>Total attended: {stats.attendedTotal}</li>
            <li>Trainings: {stats.trainings}</li>
            <li>Gamedays: {stats.gamedays}</li>
            <li>Other events: {stats.otherEvents}</li>
          </ul>
        )}
      </div>
    </div>
  );
}
