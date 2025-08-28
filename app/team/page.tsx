'use client';
import { useEffect, useState } from 'react';

type Team = { id: string; name: string; sport: 'handball'|'football'|'soccer' };

const SPORT_LABEL: Record<Team['sport'], string> = {
  handball: 'Handball',
  football: 'Football',
  soccer: 'Soccer',
};

const sports: Array<{label: string; value: Team['sport']}> = [
  { label: 'Handball', value: 'handball' },
  { label: 'Football', value: 'football' },
  { label: 'Soccer', value: 'soccer' },
];

export default function TeamPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [name, setName] = useState('');
  const [sport, setSport] = useState<Team['sport']>('soccer');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function load() {
    const res = await fetch('/api/teams?limit=200', { cache: 'no-store' });
    if (res.ok) {
      setTeams(await res.json());
    } else if (res.status === 403) {
      setError('Forbidden: admin access required.');
    }
  }

  useEffect(() => { load(); }, []);

  async function createTeam(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) { setError('Name required'); return; }
    setLoading(true);
    try {
      const res = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), sport }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'Failed to create'); }
      else { setName(''); setSport('soccer'); await load(); }
    } finally {
      setLoading(false);
    }
  }

  async function updateTeam(id: string, patch: Partial<Team>) {
    setSavingId(id);
    try {
      const res = await fetch(`/api/teams/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const d = await res.json().catch(()=>({}));
      if (!res.ok) {
        alert(d.error || 'Update failed');
      } else {
        await load();
      }
    } finally {
      setSavingId(null);
    }
  }

  async function deleteTeam(id: string) {
    const sure = confirm('Delete this team? This cannot be undone.');
    if (!sure) return;
    setSavingId(id);
    try {
      const res = await fetch(`/api/teams/${id}`, { method: 'DELETE' });
      const d = await res.json().catch(()=>({}));
      if (!res.ok) {
        alert(d.error || 'Delete failed');
      } else {
        await load();
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold mb-4">Teams</h1>

      <form onSubmit={createTeam} className="flex flex-wrap gap-2 mb-4 items-center">
        <input className="border rounded px-3 py-2 flex-grow min-w-[220px]" placeholder="Team name" value={name} onChange={e=>setName(e.target.value)} />
        <select className="border rounded px-3 py-2" value={sport} onChange={e=>setSport(e.target.value as Team['sport'])}>
          {sports.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <button className="px-3 py-2 rounded bg-sky-600 text-white disabled:opacity-60" disabled={loading} type="submit">
          {loading ? 'Creating…' : 'Create'}
        </button>
      </form>
      {error && <p className="text-red-600 text-sm mb-2">{error}</p>}

      <div className="border rounded-xl overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-gray-50">
            <tr>
              <th className="p-2">Name</th>
              <th className="p-2">Sport</th>
              <th className="p-2">Actions</th>
              <th className="p-2">ID</th>
            </tr>
          </thead>
          <tbody>
            {teams.map(t => (
              <tr key={t.id} className="border-t">
                <td className="p-2">
                  <input
                    className="border rounded px-2 py-1 w-full"
                    defaultValue={t.name}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v && v !== t.name) updateTeam(t.id, { name: v });
                    }}
                  />
                </td>
                <td className="p-2">
                  <select
                    className="border rounded px-2 py-1"
                    defaultValue={t.sport}
                    onChange={(e) => updateTeam(t.id, { sport: e.target.value as Team['sport'] })}
                  >
                    {sports.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </td>
                <td className="p-2">
                  <button
                    className="px-2 py-1 rounded bg-red-600 text-white disabled:opacity-60"
                    disabled={savingId === t.id}
                    onClick={() => deleteTeam(t.id)}
                  >
                    Delete
                  </button>
                </td>
                <td className="p-2 text-xs text-gray-500">{t.id}</td>
              </tr>
            ))}
            {teams.length === 0 && <tr><td className="p-3 text-gray-600" colSpan={4}>No teams yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
