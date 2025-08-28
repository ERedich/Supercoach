export const dynamic = 'force-dynamic';
export async function GET() {
  const now = new Date();
  const dt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Supercoach Next Postgres//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH',
    'BEGIN:VEVENT',`UID:demo-${now.getTime()}@supercoach`,`DTSTAMP:${dt(now)}`,
    `DTSTART:${dt(new Date(now.getTime()+3600_000))}`,`DTEND:${dt(new Date(now.getTime()+7200_000))}`,
    'SUMMARY:Demo Training','LOCATION:Local Field','END:VEVENT','END:VCALENDAR'
  ].join('\r\n');
  return new Response(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="team.ics"' } });
}
