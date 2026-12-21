import { dbConnect } from "@/lib/db";
import { addDays, mondayOf, parseYmd, ymd } from "@/lib/dates";
import { viewerTeamIds } from "@/lib/access";
import { siteUrl } from "@/lib/email";
import { Membership, Practice, Team, User, WeeklyPlan } from "@/lib/models";
import { at } from "@/lib/reminders";
import { isGame } from "@/lib/sports";
import { gamePath } from "@/lib/events";

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
// RFC 5545 text: escape \ ; , and turn every line break into \n, so coach-typed text can't add calendar lines.
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r\n|\r|\n/g, "\\n");

/**
 * Personal calendar feed (iCalendar): practices and game days of the user's teams.
 * Google, Apple and Outlook calendars subscribe to it and refresh it on their own.
 */
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const token = (await params).file.replace(/\.ics$/, "");
  await dbConnect();
  const user = token.length >= 20 ? await User.findOne({ calToken: token }).lean() : null;
  if (!user) return new Response("Not found", { status: 404 });

  const m = await Membership.findOne({ userId: user._id }).lean();
  const staffTeams = m ? await Team.find(m.role === "admin" ? { academyId: m.academyId } : { academyId: m.academyId, coachIds: user._id }, { _id: 1 }).lean() : [];
  const teamIds = [...new Set([...staffTeams.map((t) => String(t._id)), ...(await viewerTeamIds(String(user._id)))])];
  const teams = new Map((await Team.find({ _id: { $in: teamIds } }).lean()).map((t) => [String(t._id), t]));

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const from = addDays(today, -30), to = addDays(today, 180);
  const weeks: string[] = [];
  for (let w = mondayOf(from); w <= to; w = addDays(w, 7)) weeks.push(ymd(w));
  const [practices, plans] = await Promise.all([
    Practice.find({ teamId: { $in: teamIds }, date: { $gte: from, $lte: to } }).lean(),
    WeeklyPlan.find({ teamId: { $in: teamIds }, weekStart: { $in: weeks }, publishedAt: { $ne: null } }).lean(),
  ]);

  const site = siteUrl(), now = stamp(new Date());
  const ev: string[] = [];
  const add = (uid: string, start: Date, end: Date, title: string, where: string, desc: string, url: string) => ev.push(
    "BEGIN:VEVENT", `UID:${uid}@sportsdraw`, `DTSTAMP:${now}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(title)}`, ...(where ? [`LOCATION:${esc(where)}`] : []), `DESCRIPTION:${esc(desc)}`, `URL:${url}`, "END:VEVENT",
  );
  for (const p of practices) {
    const t = teams.get(String(p.teamId));
    if (!t || !p.startTime) continue;
    const start = at(p.date, p.startTime);
    if (isNaN(+start)) continue;
    const end = p.endTime && p.endTime > p.startTime ? at(p.date, p.endTime) : new Date(+start + 90 * 60_000);
    add(`practice-${p._id}`, start, end, `${t.name} practice`, p.location, p.goals.length ? `Focus: ${p.goals.join(", ")}` : "Practice", `${site}/teams/${p.teamId}/practices/${p._id}`);
  }
  for (const pl of plans) {
    const t = teams.get(String(pl.teamId));
    if (!t) continue;
    for (const d of pl.days) {
      if (!isGame(d.kind) || !d.time) continue;
      const day = addDays(parseYmd(pl.weekStart), d.day ?? 0), start = at(day, d.time);
      if (isNaN(+start)) continue;
      const vs = d.opponent ? ` ${d.kind === "tournament" ? "at" : "vs"} ${d.opponent}` : "";
      add(`game-${pl.teamId}-${ymd(day)}`, start, new Date(+start + 2 * 3600_000), `${t.name}${vs} (${d.kind === "tournament" ? "tournament" : "game"})`, d.place ?? "", d.notes || "Game day", site + gamePath(pl.teamId, ymd(day)));
    }
  }
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Sports Draw//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Sports Draw", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", ...ev, "END:VCALENDAR"].join("\r\n");
  return new Response(body, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store" } });
}
