# upgrade_zip_city.ps1
# Run from your project root (where package.json is).
# Adds zipCode & city to User, updates APIs & pages, always-visible Stats in User Handling,
# then runs Prisma format/generate/migrate.

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Write-Step($msg)  { Write-Host "• $msg" -ForegroundColor Cyan }
function Write-OK($msg)    { Write-Host "✓ $msg" -ForegroundColor Green }
function Write-Warn($msg)  { Write-Host "! $msg" -ForegroundColor Yellow }
function Backup-File($path){
  if (Test-Path $path) {
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $backup = "$path.bak.$stamp"
    Copy-Item $path $backup -Force
    Write-OK "Backup created: $backup"
  }
}
function Ensure-Dir($path){
  if (-not (Test-Path $path)) { New-Item -ItemType Directory -Path $path | Out-Null }
}
function Write-Text($path, [string]$content){
  Ensure-Dir (Split-Path $path)
  # UTF8 without BOM
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($path, $content, $utf8NoBom)
  Write-OK "Wrote: $path"
}

# --- Validate root
if (-not (Test-Path ".\package.json")) {
  Write-Warn "package.json not found in current directory."
  Write-Warn "Please cd into the project root and run again."
  exit 1
}

# Suggest stopping dev server
Write-Warn "If 'npm run dev' is running, stop it (Ctrl+C) before continuing."
Start-Sleep -Seconds 1

# --- Prisma schema (full file, includes zipCode & city)
$schemaPrisma = @'
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  coach
  player
  manager
}

enum EventType {
  training
  game
  meeting
}

enum ParticipationStatus {
  yes
  no
  maybe
}

model User {
  id             String   @id @default(cuid())
  email          String   @unique
  passwordHash   String

  firstName      String?
  lastName       String?
  birthdate      DateTime?
  address        String?
  remarks        String?
  jerseyNr       String?
  zipCode        String?   // NEW
  city           String?   // NEW

  avatarUrl      String?
  createdAt      DateTime  @default(now())

  memberships    TeamMembership[]
  participations Participation[]
}

model Team {
  id        String   @id @default(cuid())
  name      String
  seasonId  String?
  clubId    String?
  createdAt DateTime @default(now())

  members   TeamMembership[]
  events    Event[]
}

model TeamMembership {
  id        String   @id @default(cuid())
  teamId    String
  userId    String
  role      Role     @default(player)
  createdAt DateTime @default(now())

  team Team @relation(fields: [teamId], references: [id], onDelete: Cascade)
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([teamId, userId])
}

model Event {
  id         String    @id @default(cuid())
  teamId     String
  type       EventType @default(training)
  startsAt   DateTime
  endsAt     DateTime
  rrule      String?
  location   String?
  notes      String?
  capacity   Int?
  createdAt  DateTime  @default(now())

  team           Team             @relation(fields: [teamId], references: [id], onDelete: Cascade)
  participations Participation[]
}

model Participation {
  id        String               @id @default(cuid())
  eventId   String
  userId    String
  status    ParticipationStatus  @default(maybe)
  comment   String?
  updatedAt DateTime             @updatedAt

  event Event @relation(fields: [eventId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([eventId, userId])
}
'@

# --- API: app/api/users/route.ts
$apiUsersRoute = @'
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import * as bcrypt from 'bcryptjs';

export async function GET() {
  const users = await prisma.user.findMany({
    select: {
      id: true, email: true,
      firstName: true, lastName: true, birthdate: true,
      address: true, remarks: true, jerseyNr: true,
      zipCode: true, city: true,
    },
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json(users);
}

export async function POST(req: Request) {
  const body = await req.json();
  const {
    email, password,
    firstName, lastName, birthdate, address, remarks, jerseyNr, zipCode, city,
  } = body;

  if (!email || !password) {
    return NextResponse.json({ error: 'Missing email or password' }, { status: 400 });
  }

  const hash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: hash,
      firstName, lastName,
      birthdate: birthdate ? new Date(birthdate) : null,
      address, remarks, jerseyNr, zipCode, city,
    },
    select: { id: true, email: true },
  });

  // Auto-assign to Demo Team as player
  const demoTeamId = process.env.DEMO_TEAM_ID || '000000000000000000000000';
  await prisma.teamMembership.create({
    data: { teamId: demoTeamId, userId: user.id, role: 'player' },
  });

  return NextResponse.json({ id: user.id });
}
'@

# --- API: app/api/users/me/route.ts
$apiUsersMeRoute = @'
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions } from '@/lib/session';

export async function GET() {
  const session = await getIronSession<{ user?: any }>(cookies(), sessionOptions);
  if (!session.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true, email: true,
      firstName: true, lastName: true, birthdate: true,
      address: true, remarks: true, jerseyNr: true,
      zipCode: true, city: true,
    },
  });
  return NextResponse.json(user);
}

export async function PATCH(req: Request) {
  const session = await getIronSession<{ user?: any }>(cookies(), sessionOptions);
  if (!session.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { firstName, lastName, birthdate, address, remarks, jerseyNr, zipCode, city } = body;

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: {
      firstName, lastName,
      birthdate: birthdate ? new Date(birthdate) : null,
      address, remarks, jerseyNr, zipCode, city,
    },
    select: {
      id: true, email: true,
      firstName: true, lastName: true, birthdate: true,
      address: true, remarks: true, jerseyNr: true,
      zipCode: true, city: true,
    },
  });
  return NextResponse.json(user);
}
'@

# --- PAGE: app/player/page.tsx (add zipCode & city inputs)
$playerPage = @'
"use client";
import { useEffect, useState } from "react";

export default function Player() {
  const [profile, setProfile] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/users/me");
      if (res.ok) setProfile(await res.json());
    })();
  }, []);

  async function save() {
    setError(null);
    const res = await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || "Save failed");
    }
  }

  if (!profile) return <p>Loading…</p>;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Player Profile</h1>
      <div className="grid gap-2 max-w-xl">
        <label className="text-sm">First name</label>
        <input className="border rounded px-3 py-2"
               value={profile.firstName || ""} onChange={e=>setProfile({...profile, firstName:e.target.value})} />

        <label className="text-sm">Last name</label>
        <input className="border rounded px-3 py-2"
               value={profile.lastName || ""} onChange={e=>setProfile({...profile, lastName:e.target.value})} />

        <label className="text-sm">Birthdate</label>
        <input type="date" className="border rounded px-3 py-2"
               value={profile.birthdate?.slice(0,10) || ""} onChange={e=>setProfile({...profile, birthdate:e.target.value})} />

        <label className="text-sm">Address</label>
        <input className="border rounded px-3 py-2"
               value={profile.address || ""} onChange={e=>setProfile({...profile, address:e.target.value})} />

        <label className="text-sm">Zip code</label>
        <input className="border rounded px-3 py-2"
               value={profile.zipCode || ""} onChange={e=>setProfile({...profile, zipCode:e.target.value})} />

        <label className="text-sm">City</label>
        <input className="border rounded px-3 py-2"
               value={profile.city || ""} onChange={e=>setProfile({...profile, city:e.target.value})} />

        <label className="text-sm">Jersey #</label>
        <input className="border rounded px-3 py-2"
               value={profile.jerseyNr || ""} onChange={e=>setProfile({...profile, jerseyNr:e.target.value})} />

        <label className="text-sm">Remarks</label>
        <textarea className="border rounded px-3 py-2"
               value={profile.remarks || ""} onChange={e=>setProfile({...profile, remarks:e.target.value})} />

        <button onClick={save} className="bg-sky-600 text-white rounded px-3 py-2 mt-2 w-fit">Save</button>
        {error && <p className="text-red-600 text-sm">{error}</p>}
      </div>
    </div>
  );
}
'@

# --- PAGE: app/user-handling/page.tsx (always-visible Stats panel at bottom)
$userHandlingPage = @'
"use client";
import { useEffect, useMemo, useState } from "react";

type Row = {
  id: string;
  email: string;
  name: string | null;
  jerseyNr: string | null;
  role: "coach" | "player" | "manager" | null;
};

export default function UserHandling() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [form, setForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    birthdate: "",
    address: "",
    remarks: "",
    jerseyNr: "",
    zipCode: "",
    city: "",
  });

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [stats, setStats] = useState<any | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  async function load() {
    const res = await fetch("/api/user-handling/users");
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
      (r.name ?? "").toLowerCase().includes(q) ||
      (r.jerseyNr ?? "").toLowerCase().includes(q)
    );
  }, [rows, filter]);

  async function createUser() {
    const payload = { ...form };
    if (!payload.email || !payload.password) {
      alert("Email and password are required.");
      return;
    }
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error || "Failed to create user");
      return;
    }
    setForm({
      email: "", password: "",
      firstName: "", lastName: "", birthdate: "",
      address: "", remarks: "", jerseyNr: "",
      zipCode: "", city: "",
    });
    await load();
  }

  async function setRole(userId: string, role: "coach" | "player" | "manager") {
    try {
      setSaving(userId);
      const res = await fetch("/api/user-handling/set-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });
      if (!res.ok) {
        const d = await res.json().catch(()=>({}));
        alert(d.error || "Unable to change role");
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
        <input className="border rounded px-3 py-2" placeholder="Search name / email / jersey…"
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
            {visible.map(u => (
              <tr className={`border-t cursor-pointer ${u.id===selectedUserId ? "bg-sky-50" : ""}`}
                  key={u.id}
                  onClick={() => setSelectedUserId(u.id)}>
                <td className="p-2">{u.name || "—"}</td>
                <td className="p-2">{u.email}</td>
                <td className="p-2">{u.jerseyNr || "—"}</td>
                <td className="p-2">
                  <span className="inline-block px-2 py-1 rounded bg-gray-100 text-sm">{u.role ?? "—"}</span>
                </td>
                <td className="p-2">
                  <div className="flex flex-wrap gap-2">
                    {(["coach","manager","player"] as const).map(r => (
                      <button key={r}
                        disabled={saving === u.id || u.role === r}
                        onClick={() => setRole(u.id, r)}
                        className={`px-2 py-1 rounded border text-sm ${
                          u.role === r ? "bg-sky-600 text-white border-sky-600" : "bg-white hover:bg-gray-50"
                        }`}>
                        {r}
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr><td className="p-3 text-gray-600" colSpan={5}>No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Always-visible stats panel */}
      <div className="mt-4 border rounded-xl p-4">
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
'@

# --- Write files with backups
Write-Step "Updating Prisma schema"
Backup-File ".\prisma\schema.prisma"
Write-Text ".\prisma\schema.prisma" $schemaPrisma

Write-Step "Updating API routes"
Backup-File ".\app\api\users\route.ts"
Write-Text ".\app\api\users\route.ts" $apiUsersRoute

Backup-File ".\app\api\users\me\route.ts"
Write-Text ".\app\api\users\me\route.ts" $apiUsersMeRoute

Write-Step "Updating pages"
Backup-File ".\app\player\page.tsx"
Write-Text ".\app\player\page.tsx" $playerPage

Ensure-Dir ".\app\user-handling"
Backup-File ".\app\user-handling\page.tsx"
Write-Text ".\app\user-handling\page.tsx" $userHandlingPage

# --- Prisma generate & migrate
Write-Step "Formatting Prisma schema"
npx prisma format | Out-Host

Write-Step "Generating Prisma client"
npx prisma generate | Out-Host

Write-Step "Creating & applying migration: add_zip_city"
npm run prisma:migrate -- --name add_zip_city | Out-Host

Write-OK "All done!"
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1) Restart your dev server: npm run dev"
Write-Host "2) Open http://localhost:3000/user-handling and http://localhost:3000/player to verify the new fields."
