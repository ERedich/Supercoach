#!/usr/bin/env python3
"""Force Team sport UI/API + schema (enum) if missing — v2 (fixes TS &&/||).

This will:
- Overwrite app/team/page.tsx to include sport dropdown (create) and sport select (edit).
- Overwrite app/api/teams/route.ts to require & return sport.
- Add app/api/teams/[id]/route.ts with GET/PATCH/DELETE for editing/deleting teams.
- Ensure prisma/schema.prisma contains:
    enum Sport { handball football soccer }
    model Team { sport Sport @default(soccer) }
- Run: npx prisma format, and if schema changed runs a migration, then npx prisma generate

Run from project root:
  python force_team_sport_ui_v2.py
"""
import re, sys, subprocess, shutil, datetime
from pathlib import Path

ROOT = Path('.').resolve()

def ok(m): print('✓', m)
def info(m): print('•', m)
def warn(m): print('!', m)

def ensure_root():
    if not (ROOT / 'package.json').exists():
        warn('package.json not found. cd into your project root and run again.')
        sys.exit(1)

def backup(p: Path):
    if p.exists():
        ts = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
        bak = p.with_suffix(p.suffix + f'.bak.{ts}')
        bak.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, bak)
        ok(f'Backup: {bak}')

def write_text(p: Path, s: str):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(s, encoding='utf-8')
    ok(f'Wrote: {p}')

def run(cmd: str):
    try:
        subprocess.check_call(cmd, shell=True)
        return True
    except subprocess.CalledProcessError:
        warn(f'Command failed: {cmd}'); return False

def patch_schema(path: Path):
    src = path.read_text(encoding='utf-8')
    changed = False

    if 'enum Sport' not in src:
        src = src.rstrip() + "\n\n" + "enum Sport {\n  handball\n  football\n  soccer\n}\n"
        changed = True

    tm = re.search(r'model\s+Team\s*\{(.*?)\n\}', src, flags=re.S)
    if tm:
        body = tm.group(1)
        if ' sport ' not in body and '\nsport ' not in body:
            # Insert after "name String" if present, else at top of model
            if re.search(r'\n\s*name\s+String', body):
                body2 = re.sub(r'(\n\s*name\s+String.*?\n)', r"\1  sport       Sport    @default(soccer)\n", body, count=1, flags=re.S)
            else:
                body2 = "  sport       Sport    @default(soccer)\n" + body
            src = src.replace(body, body2, 1)
            changed = True
    else:
        warn('Team model not found in schema.prisma')

    if changed:
        path.write_text(src, encoding='utf-8')
        ok('Schema updated with Sport enum / Team.sport')

    return changed

TEAM_PAGE_TSX = """'use client';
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
"""

API_TEAMS_ROUTE_TS = """export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

const allowedSports = ['handball', 'football', 'soccer'] as const;
type Sport = typeof allowedSports[number];

async function requireAdmin() {
  const session = await getIronSession<any>(cookies(), sessionOptions);
  const userId =
    session?.user?.id ??
    session?.userId ??
    (typeof session?.user === 'string' ? session.user : null);
  if (!userId) return null;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  return me?.isAdmin ? true : null;
}

export async function GET(req: Request) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const sport = (searchParams.get('sport') || '').trim().toLowerCase();
  const limitParam = Number(searchParams.get('limit'));
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(50, Math.floor(limitParam)) : 20;

  const where: any = {};
  if (q) where.name = { contains: q, mode: 'insensitive' as const };
  if (sport && (allowedSports as readonly string[]).includes(sport)) where.sport = sport as Sport;

  const teams = await prisma.team.findMany({
    where: Object.keys(where).length ? where : undefined,
    select: { id: true, name: true, sport: true },
    orderBy: [{ name: 'asc' }],
    take: limit,
  });
  return NextResponse.json(teams);
}

export async function POST(req: Request) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { name, sport } = await req.json().catch(() => ({}));
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return NextResponse.json({ error: 'Name too short' }, { status: 400 });
  }
  const s = String(sport || '').toLowerCase();
  if (!(allowedSports as readonly string[]).includes(s)) {
    return NextResponse.json({ error: 'Invalid sport. Use handball, football, or soccer.' }, { status: 400 });
  }

  const t = await prisma.team.create({
    data: { name: name.trim(), sport: s as Sport },
    select: { id: true, name: true, sport: true },
  });
  return NextResponse.json(t, { status: 201 });
}
"""

API_TEAM_ID_ROUTE_TS = """export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

const allowedSports = ['handball', 'football', 'soccer'] as const;
type Sport = typeof allowedSports[number];

async function requireAdmin() {
  const session = await getIronSession<any>(cookies(), sessionOptions);
  const userId =
    session?.user?.id ??
    session?.userId ??
    (typeof session?.user === 'string' ? session.user : null);
  if (!userId) return null;
  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });
  return me?.isAdmin ? true : null;
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const t = await prisma.team.findUnique({ where: { id: params.id }, select: { id: true, name: true, sport: true } });
  if (!t) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(t);
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { name, sport } = await req.json().catch(() => ({}));
  const data: any = {};

  if (typeof name === 'string' && name.trim().length >= 2) data.name = name.trim();
  if (typeof sport === 'string') {
    const s = sport.toLowerCase();
    if ((allowedSports as readonly string[]).includes(s)) data.sport = s as Sport;
  }

  if (!Object.keys(data).length) return NextResponse.json({ error: 'No valid fields' }, { status: 400 });

  const t = await prisma.team.update({
    where: { id: params.id },
    data,
    select: { id: true, name: true, sport: true }
  });
  return NextResponse.json(t);
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const ok = await requireAdmin();
  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  await prisma.team.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
"""

def main():
  ensure_root()

  files = {
    ROOT / 'app' / 'team' / 'page.tsx': TEAM_PAGE_TSX,
    ROOT / 'app' / 'api' / 'teams' / 'route.ts': API_TEAMS_ROUTE_TS,
    ROOT / 'app' / 'api' / 'teams' / '[id]' / 'route.ts': API_TEAM_ID_ROUTE_TS,
  }
  for p, content in files.items():
    backup(p)
    write_text(p, content)

  schema = ROOT / 'prisma' / 'schema.prisma'
  changed = False
  if schema.exists():
    changed = patch_schema(schema)
  else:
    warn('prisma/schema.prisma not found')

  run('npx prisma format')
  if changed:
    run('npx prisma migrate dev --name ensure_team_sport')
  run('npx prisma generate')

  ok('All done. Restart dev server. Visit /team — you should see the Sport dropdown and editing.')

if __name__ == '__main__':
  main()
