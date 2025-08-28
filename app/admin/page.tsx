'use client';
import { useEffect, useMemo, useState, useRef } from 'react';

type Row = {
  id: string;
  email: string;
  name: string | null;
  jerseyNr: string | null;
  isAdmin: boolean;
  teams: { id: string; name: string; sport: 'handball'|'football'|'soccer' }[];
};

type Form = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  birthdate: string;
  address: string;
  remarks: string;
  jerseyNr: string;
  zipCode: string;
  city: string;
  isAdmin: boolean;
};

type Team = { id: string; name: string; sport: 'handball'|'football'|'soccer' };

const SPORT_LABEL: Record<Team['sport'], string> = {
  handball: 'Handball',
  football: 'Football',
  soccer: 'Soccer',
};

export default function AdminUserManagement() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [stats, setStats] = useState<any | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Multi-select state with sport filter
  const [selectedTeams, setSelectedTeams] = useState<Team[]>([]);
  const [query, setQuery] = useState('');
  const [sportFilter, setSportFilter] = useState<Team['sport'] | ''>('');
  const [options, setOptions] = useState<Team[]>([]);
  const [open, setOpen] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const debounceRef = useRef<number | null>(null);

  const emptyForm: Form = {
    email: '', password: '',
    firstName: '', lastName: '', birthdate: '',
    address: '', remarks: '',
    jerseyNr: '', zipCode: '', city: '',
    isAdmin: false,
  };
  const [form, setForm] = useState<Form>(emptyForm);

  async function loadList() {
    const res = await fetch('/api/user-handling/users', { cache: 'no-store' });
    if (res.ok) {
      const list = await res.json();
      setRows(list);
      if (selectedUserId && !list.find((u: Row) => u.id === selectedUserId)) {
        setSelectedUserId(null);
        setForm(emptyForm);
        setSelectedTeams([]);
      }
    } else if (res.status === 403) {
      alert('Forbidden: admin access required.');
    }
  }
  useEffect(() => { loadList(); }, []);

  useEffect(() => {
    if (!selectedUserId) { setStats(null); setSelectedTeams([]); return; }
    setStatsLoading(true);
    fetch(`/api/user-handling/stats?userId=${selectedUserId}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => setStats(d))
      .finally(() => setStatsLoading(false));

    // Load current assigned teams
    fetch(`/api/users/${selectedUserId}/teams`)
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.teams) setSelectedTeams(d.teams);
        else setSelectedTeams([]);
      });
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

  async function selectUser(userId: string) {
    setSelectedUserId(userId);
    const res = await fetch(`/api/users/${userId}`);
    if (res.ok) {
      const u = await res.json();
      setForm({
        email: u.email || '',
        password: '',
        firstName: u.firstName || '',
        lastName: u.lastName || '',
        birthdate: u.birthdate ? String(u.birthdate).slice(0,10) : '',
        address: u.address || '',
        remarks: u.remarks || '',
        jerseyNr: u.jerseyNr || '',
        zipCode: u.zipCode || '',
        city: u.city || '',
        isAdmin: !!u.isAdmin,
      });
    } else if (res.status === 403) {
      alert('Forbidden: admin access required.');
    }
  }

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
    setForm(emptyForm);
    await loadList();
  }

  async function saveChanges() {
    if (!selectedUserId) return;
    const payload: any = { ...form };
    if (!payload.password) delete payload.password;
    const res = await fetch(`/api/users/${selectedUserId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(()=>({}));
    if (!res.ok) { alert(data.error || 'Save failed'); return; }
    await loadList();
  }

  async function saveTeams() {
    if (!selectedUserId) return;
    const teamIds = selectedTeams.map(t => t.id);
    const res = await fetch(`/api/users/${selectedUserId}/teams`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamIds }),
    });
    const data = await res.json().catch(()=>({}));
    if (!res.ok) { alert(data.error || 'Save teams failed'); return; }
    await loadList();
  }

  async function fetchOptions(q: string) {
    setLoadingOptions(true);
    try {
      const params = new URLSearchParams({ q, limit: '20' });
      if (sportFilter) params.set('sport', sportFilter);
      const res = await fetch(`/api/teams?${params.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const list: Team[] = await res.json();
        // Filter out already selected
        const selectedIds = new Set(selectedTeams.map(t => t.id));
        setOptions(list.filter(t => !selectedIds.has(t.id)));
      }
    } finally {
      setLoadingOptions(false);
    }
  }

  function onQueryChange(val: string) {
    setQuery(val);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      fetchOptions(val);
    }, 250);
  }

  function addTeam(t: Team) {
    if (selectedTeams.find(s => s.id === t.id)) return;
    setSelectedTeams(prev => [...prev, t]);
    setQuery('');
    setOptions([]);
    setOpen(false);
  }

  function removeTeam(id: string) {
    setSelectedTeams(prev => prev.filter(t => t.id !== id));
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Admin — User Management</h1>

      <div className="flex items-center gap-3 mb-3">
        <input className="border rounded px-3 py-2" placeholder="Search name / email / jersey…"
               value={filter} onChange={e=>setFilter(e.target.value)} />
        <button className="px-3 py-2 rounded bg-gray-100" onClick={loadList}>Reload</button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Left: table */}
        <div className="overflow-x-auto border rounded-xl">
          <table className="w-full text-left">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Email</th>
                <th className="p-2">Jersey</th>
                <th className="p-2">Teams</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(u => (
                <tr className={`border-t cursor-pointer ${u.id===selectedUserId ? 'bg-sky-50' : ''}`}
                    key={u.id}
                    onClick={() => selectUser(u.id)}>
                  <td className="p-2">{u.name || '—'}</td>
                  <td className="p-2">{u.email}</td>
                  <td className="p-2">{u.jerseyNr || '—'}</td>
                  <td className="p-2 text-sm text-gray-700">
                    {u.teams?.length ? u.teams.map(t => `${t.name} (${SPORT_LABEL[t.sport]})`).join(', ') : '—'}
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td className="p-3 text-gray-600" colSpan={4}>No users found.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Right: form */}
        <div className="border rounded-xl p-4">
          <h2 className="font-semibold mb-3">{selectedUserId ? 'Edit user' : 'Create new user'}</h2>
          <div className="grid gap-2 md:grid-cols-2">
            <input className="border rounded px-3 py-2 md:col-span-2" placeholder="Email *"
                   value={form.email} onChange={e=>setForm({...form, email:e.target.value})}/>
            <input className="border rounded px-3 py-2 md:col-span-2" placeholder={selectedUserId ? 'Password (leave blank to keep)' : 'Password *'}
                   type="password" value={form.password} onChange={e=>setForm({...form, password:e.target.value})}/>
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

            <div className="flex items-center gap-2 md:col-span-2">
              <input id="isAdmin" type="checkbox"
                     checked={form.isAdmin}
                     onChange={e=>setForm({...form, isAdmin: e.target.checked})}/>
              <label htmlFor="isAdmin" className="select-none">isAdmin (access to admin panel)</label>
            </div>

            <textarea className="border rounded px-3 py-2 md:col-span-2" placeholder="Remarks"
                   value={form.remarks} onChange={e=>setForm({...form, remarks:e.target.value})}/>
          </div>

          {!selectedUserId ? (
            <button className="mt-3 px-3 py-2 rounded bg-sky-600 text-white" onClick={createUser}>Create</button>
          ) : (
            <div className="flex gap-2 mt-3">
              <button className="px-3 py-2 rounded bg-sky-600 text-white" onClick={saveChanges}>Save user</button>
              <button className="px-3 py-2 rounded bg-white border" onClick={() => { setSelectedUserId(null); setForm(emptyForm); setSelectedTeams([]); }}>Clear</button>
              <button className="ml-auto px-3 py-2 rounded bg-red-600 text-white" onClick={async () => {
                if (!selectedUserId) return;
                const email = form.email || 'this user';
                const sure = confirm(`Delete ${email}? This cannot be undone.`);
                if (!sure) return;
                const res = await fetch(`/api/users/${selectedUserId}`, { method: 'DELETE' });
                const data = await res.json().catch(()=>({}));
                if (!res.ok) { alert(data.error || 'Delete failed'); return; }
                setSelectedUserId(null);
                setForm(emptyForm);
                setStats(null);
                setSelectedTeams([]);
                await loadList();
              }}>Delete user</button>
            </div>
          )}
        </div>
      </div>

      {/* Team assignment — Multi-select with sport filter */}
      <div className="mt-6 border rounded-xl p-4 relative">
        <h3 className="font-semibold mb-2">Team assignments</h3>
        {!selectedUserId ? (
          <p className="text-gray-600">Select a user to assign teams.</p>
        ) : (
          <div>
            <div className="flex flex-wrap gap-2 mb-2">
              {selectedTeams.map(t => (
                <span key={t.id} className="inline-flex items-center gap-2 px-2 py-1 rounded-full bg-gray-100 text-sm">
                  {t.name} <span className="text-gray-600">({SPORT_LABEL[t.sport]})</span>
                  <button className="text-gray-600 hover:text-black" onClick={() => removeTeam(t.id)} aria-label={`Remove ${t.name}`}>
                    ×
                  </button>
                </span>
              ))}
              {selectedTeams.length === 0 && <span className="text-gray-500 text-sm">No teams selected.</span>}
            </div>

            <div className="flex items-center gap-2 mb-2">
              <select className="border rounded px-2 py-2"
                      value={sportFilter}
                      onChange={(e) => { setSportFilter(e.target.value as any); fetchOptions(query); }}>
                <option value="">All sports</option>
                <option value="handball">Handball</option>
                <option value="football">Football</option>
                <option value="soccer">Soccer</option>
              </select>
              <div className="relative flex-1">
                <input
                  className="border rounded px-3 py-2 w-full"
                  placeholder="Search and add teams…"
                  value={query}
                  onChange={(e) => onQueryChange(e.target.value)}
                  onFocus={() => { setOpen(true); fetchOptions(''); }}
                />
                {open && (
                  <div className="absolute z-10 mt-1 w-full border rounded bg-white max-h-64 overflow-auto shadow">
                    {loadingOptions ? (
                      <div className="p-3 text-sm text-gray-600">Loading…</div>
                    ) : options.length === 0 ? (
                      <div className="p-3 text-sm text-gray-600">No matches.</div>
                    ) : (
                      options.map(opt => (
                        <button
                          type="button"
                          key={opt.id}
                          className="w-full text-left px-3 py-2 hover:bg-gray-50"
                          onClick={() => addTeam(opt)}
                        >
                          {opt.name} <span className="text-gray-600">({SPORT_LABEL[opt.sport]})</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
              <button className="px-3 py-2 rounded border" onClick={() => { setQuery(''); setOptions([]); setOpen(false); }}>
                Close
              </button>
            </div>

            <div>
              <button disabled={!selectedUserId} className="px-3 py-2 rounded bg-sky-600 text-white disabled:opacity-50" onClick={saveTeams}>
                Save teams
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Always-visible stats panel */}
      <div className="mt-6 border rounded-xl p-4">
        <h3 className="font-semibold mb-2">Attendance stats</h3>
        {!selectedUserId ? (
          <p className="text-gray-600">Select a user row above to view their stats.</p>
        ) : statsLoading ? (
          <p>Loading…</p>
        ) : !stats ? (
          <p className="text-gray-600">No data.</p>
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
