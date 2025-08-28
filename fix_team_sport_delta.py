#!/usr/bin/env python3
"""Apply the missing 'sport' feature for Team.

Delta from running add_teams_and_nav.py:
- DB lacks `enum Sport` and `Team.sport`
- /api/teams doesn't read/write `sport`
- /team page UI has no sport field

This script:
- Patches prisma/schema.prisma to add `enum Sport { handball football soccer }` and `Team.sport Sport @default(soccer)`
- Rewrites app/api/teams/route.ts to support sport in GET/POST
- Rewrites app/team/page.tsx to include a sport dropdown
- Runs: npx prisma format, npx prisma migrate dev --name add_team_sport, npx prisma generate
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

def add_enum_and_field(schema_src: str) -> str:
    # Add enum Sport if missing
    if 'enum Sport' not in schema_src:
        insert_pos = None
        m = re.search(r'(enum\s+ParticipationStatus\s*\{[^}]*\})', schema_src, flags=re.S)
        if m:
            insert_pos = m.end()
            schema_src = schema_src[:insert_pos] + "\n\n" + "enum Sport {\n  handball\n  football\n  soccer\n}\n" + schema_src[insert_pos:]
        else:
            schema_src = schema_src.rstrip() + "\n\n" + "enum Sport {\n  handball\n  football\n  soccer\n}\n"

    # Ensure Team has sport field
    tm = re.search(r'model\s+Team\s*\{(.*?)\n\}', schema_src, flags=re.S)
    if tm:
        body = tm.group(1)
        if ' sport ' not in body and '\nsport ' not in body and 'sport ' not in body.splitlines()[0]:
            # Try to insert after "name  String" if present; else at top
            if re.search(r'\n\s*name\s+String', body):
                body2 = re.sub(r'(\n\s*name\s+String.*?\n)', r"\1  sport       Sport    @default(soccer)\n", body, count=1, flags=re.S)
            else:
                body2 = "  sport       Sport    @default(soccer)\n" + body
            schema_src = schema_src.replace(body, body2, 1)
    else:
        warn('Could not find model Team in schema.prisma')

    return schema_src

def main():
    ensure_root()

    schema_path = ROOT / 'prisma' / 'schema.prisma'
    if not schema_path.exists():
        warn('prisma/schema.prisma not found'); sys.exit(1)

    backup(schema_path)
    src = schema_path.read_text(encoding='utf-8')
    patched = add_enum_and_field(src)
    write_text(schema_path, patched)

    write_text(ROOT / 'app' / 'api' / 'teams' / 'route.ts', "export const dynamic = 'force-dynamic';\nexport const runtime = 'nodejs';\n\nimport { NextResponse } from 'next/server';\nimport { prisma } from '@/lib/prisma';\nimport { getIronSession } from 'iron-session';\nimport { cookies } from 'next/headers';\nimport { sessionOptions } from '@/lib/session';\n\nconst allowedSports = ['handball', 'football', 'soccer'] as const;\ntype Sport = typeof allowedSports[number];\n\nasync function requireAdmin() {\n  const session = await getIronSession<any>(cookies(), sessionOptions);\n  const userId =\n    session?.user?.id ??\n    session?.userId ??\n    (typeof session?.user === 'string' ? session.user : null);\n  if (!userId) return null;\n  const me = await prisma.user.findUnique({ where: { id: userId }, select: { isAdmin: true } });\n  return me?.isAdmin ? true : null;\n}\n\nexport async function GET(req: Request) {\n  const ok = await requireAdmin();\n  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });\n\n  const { searchParams } = new URL(req.url);\n  const q = (searchParams.get('q') || '').trim();\n  const sport = (searchParams.get('sport') || '').trim().toLowerCase();\n  const limitParam = Number(searchParams.get('limit'));\n  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(50, Math.floor(limitParam)) : 20;\n\n  const where: any = {};\n  if (q) where.name = { contains: q, mode: 'insensitive' as const };\n  if (sport && (allowedSports as readonly string[]).includes(sport)) where.sport = sport as Sport;\n\n  const teams = await prisma.team.findMany({\n    where: Object.keys(where).length ? where : undefined,\n    select: { id: true, name: true, sport: true },\n    orderBy: [{ name: 'asc' }],\n    take: limit,\n  });\n  return NextResponse.json(teams);\n}\n\nexport async function POST(req: Request) {\n  const ok = await requireAdmin();\n  if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });\n\n  const { name, sport } = await req.json().catch(() => ({}));\n  if (!name || typeof name !== 'string' || name.trim().length < 2) {\n    return NextResponse.json({ error: 'Name too short' }, { status: 400 });\n  }\n  const s = String(sport || '').toLowerCase();\n  if (!(allowedSports as readonly string[]).includes(s)) {\n    return NextResponse.json({ error: 'Invalid sport. Use handball, football, or soccer.' }, { status: 400 });\n  }\n\n  const t = await prisma.team.create({\n    data: { name: name.trim(), sport: s as Sport },\n    select: { id: true, name: true, sport: true },\n  });\n  return NextResponse.json(t, { status: 201 });\n}\n")
    write_text(ROOT / 'app' / 'team' / 'page.tsx', '\'use client\';\nimport { useEffect, useState } from \'react\';\n\ntype Team = { id: string; name: string; sport: \'handball\'|\'football\'|\'soccer\' };\n\nconst sports: Array<{label: string; value: Team[\'sport\']}> = [\n  { label: \'Handball\', value: \'handball\' },\n  { label: \'Football\', value: \'football\' },\n  { label: \'Soccer\', value: \'soccer\' },\n];\n\nexport default function TeamPage() {\n  const [teams, setTeams] = useState<Team[]>([]);\n  const [name, setName] = useState(\'\');\n  const [sport, setSport] = useState<Team[\'sport\']>(\'soccer\');\n  const [error, setError] = useState<string | null>(null);\n  const [loading, setLoading] = useState(false);\n\n  async function load() {\n    const res = await fetch(\'/api/teams?limit=50\', { cache: \'no-store\' });\n    if (res.ok) {\n      setTeams(await res.json());\n    }\n  }\n\n  useEffect(() => { load(); }, []);\n\n  async function createTeam(e: React.FormEvent) {\n    e.preventDefault();\n    setError(null);\n    if (!name.trim()) { setError(\'Name required\'); return; }\n    setLoading(true);\n    try {\n      const res = await fetch(\'/api/teams\', {\n        method: \'POST\',\n        headers: { \'Content-Type\': \'application/json\' },\n        body: JSON.stringify({ name: name.trim(), sport }),\n      });\n      const d = await res.json().catch(() => ({}));\n      if (!res.ok) { setError(d.error || \'Failed to create\'); }\n      else { setName(\'\'); setSport(\'soccer\'); await load(); }\n    } finally {\n      setLoading(false);\n    }\n  }\n\n  return (\n    <div className="max-w-3xl">\n      <h1 className="text-2xl font-semibold mb-4">Teams</h1>\n\n      <form onSubmit={createTeam} className="flex flex-wrap gap-2 mb-4 items-center">\n        <input className="border rounded px-3 py-2 flex-grow min-w-[220px]" placeholder="Team name" value={name} onChange={e=>setName(e.target.value)} />\n        <select className="border rounded px-3 py-2" value={sport} onChange={e=>setSport(e.target.value as Team[\'sport\'])}>\n          {sports.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}\n        </select>\n        <button className="px-3 py-2 rounded bg-sky-600 text-white disabled:opacity-60" disabled={loading} type="submit">\n          {loading ? \'Creating…\' : \'Create\'}\n        </button>\n      </form>\n      {error && <p className="text-red-600 text-sm mb-2">{error}</p>}\n\n      <div className="border rounded-xl overflow-hidden">\n        <table className="w-full text-left">\n          <thead className="bg-gray-50">\n            <tr>\n              <th className="p-2">Name</th>\n              <th className="p-2">Sport</th>\n              <th className="p-2">ID</th>\n            </tr>\n          </thead>\n          <tbody>\n            {teams.map(t => (\n              <tr key={t.id} className="border-t">\n                <td className="p-2">{t.name}</td>\n                <td className="p-2 capitalize">{t.sport}</td>\n                <td className="p-2 text-xs text-gray-500">{t.id}</td>\n              </tr>\n            ))}\n            {teams.length === 0 && <tr><td className="p-3 text-gray-600" colSpan={3}>No teams yet.</td></tr>}\n          </tbody>\n        </table>\n      </div>\n    </div>\n  );\n}\n')

    info('Prisma: format / migrate / generate')
    run('npx prisma format')
    if not run('npx prisma migrate dev --name add_team_sport'):
        run('npm run prisma:migrate -- --name add_team_sport')
    run('npx prisma generate')

    ok('Done. Restart dev server. Visit /team to use the sport field.')

if __name__ == '__main__':
    main()
