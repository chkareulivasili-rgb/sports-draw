import "server-only";
import { viewerTeamIds } from "./access";
import { addDays, mondayOf, parseYmd, ymd } from "./dates";
import { dbConnect } from "./db";
import { sendEmail, siteUrl } from "./email";
import { Player, Rsvp, Practice, Reminder, Team, User, WeeklyPlan } from "./models";
import { sendPush } from "./push";
import { isGame } from "./sports";
import { gameEvent, gamePath, practiceEvent } from "./events";

export const GAME_LEAD_H = 4;
export const PRACTICE_LEAD_H = 2;

type Event = { key: string; ev: string; teamId: string; start: Date; lead: number; title: string; body: string; path: string };

/** Local date + "HH:MM" as a Date (server runs in the academy time zone, see instrumentation.ts). */
export function at(day: Date, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

/** True while the alarm window is open: from `lead` hours before the start until the start. */
export const isDue = (start: Date, leadH: number, now: Date) =>
  now.getTime() >= start.getTime() - leadH * 3600_000 && now < start;

/** Practices and game days starting between `from` and `to`, optionally only for some teams. */
async function events(from: Date, to: Date, teamIds?: string[]): Promise<Event[]> {
  const team = teamIds ? { teamId: { $in: teamIds } } : {};
  const day0 = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const weeks: string[] = [];
  for (let w = mondayOf(day0); w <= to; w = addDays(w, 7)) weeks.push(ymd(w));
  const practices = await Practice.find({ ...team, date: { $gte: day0, $lte: to } }).lean();
  const plans = await WeeklyPlan.find({ ...team, weekStart: { $in: weeks }, publishedAt: { $ne: null } }).lean();
  const teams = new Map((await Team.find({ _id: { $in: [...practices.map((p) => p.teamId), ...plans.map((p) => p.teamId)] } }).lean()).map((t) => [String(t._id), t]));
  const events: Event[] = [];
  for (const p of practices) {
    const team = teams.get(String(p.teamId));
    if (!team || !p.startTime) continue;
    const start = at(p.date, p.startTime);
    if (isNaN(+start)) continue; // bad time in old data: skip, never crash the whole run
    events.push({
      key: `practice:${p._id}:${start.toISOString()}`, ev: practiceEvent(p._id), teamId: String(p.teamId), start, lead: PRACTICE_LEAD_H,
      title: `Practice at ${p.startTime} · ${team.name}`,
      body: `${team.name} practice starts at ${p.startTime}${p.location ? ` at ${p.location}` : ""}. Leave in time.`,
      path: `/teams/${p.teamId}/practices/${p._id}`,
    });
  }
  for (const pl of plans) {
    const team = teams.get(String(pl.teamId));
    if (!team) continue;
    for (const d of pl.days) {
      if (!isGame(d.kind) || !d.time) continue;
      const start = at(addDays(parseYmd(pl.weekStart), d.day ?? 0), d.time);
      if (isNaN(+start)) continue;
      const what = d.kind === "tournament" ? "Tournament" : "Game";
      const vs = d.opponent ? ` ${d.kind === "tournament" ? "at" : "vs"} ${d.opponent}` : "";
      events.push({
        key: `game:${pl.teamId}:${start.toISOString()}`, ev: gameEvent(pl.teamId, ymd(start)), teamId: String(pl.teamId), start, lead: GAME_LEAD_H,
        title: `${what} day · ${team.name}${vs}`,
        body: `${team.name}${vs} starts at ${d.time}${d.place ? ` at ${d.place}` : ""}.${d.notes ? ` ${d.notes}` : ""}`,
        path: gamePath(pl.teamId, ymd(addDays(parseYmd(pl.weekStart), d.day ?? 0))),
      });
    }
  }
  return events.filter((e) => e.start >= from && e.start <= to).sort((x, y) => +x.start - +y.start);
}

/** The next alarms a player or parent will get, for the Settings page. */
export async function nextAlarms(userId: string, days = 7) {
  await dbConnect();
  const now = new Date();
  const list = await events(now, addDays(now, days), [...(await viewerTeamIds(userId))]);
  return list.map((e) => ({ title: e.title, start: e.start, alarmAt: new Date(+e.start - e.lead * 3600_000), path: e.path, game: e.key.startsWith("game") }));
}

/** Players and parents of the team who have an account, leaving out children who replied "Can't go" to the event. */
async function recipients(teamId: string, ev?: string) {
  const out = ev ? (await Rsvp.find({ event: ev, status: "no" }, { playerId: 1 }).lean()).map((r) => String(r.playerId)) : [];
  const players = (await Player.find({ teamIds: teamId }).lean()).filter((p) => !out.includes(String(p._id)));
  const ids = [...new Set(players.flatMap((p) => [p.userId, ...p.parentUserIds]).filter(Boolean).map(String))];
  return User.find({ _id: { $in: ids }, emailVerifiedAt: { $ne: null } }).lean();
}

/** Sends every alarm that is due and not sent yet. Safe to run every minute. */
export async function runReminders(now = new Date()) {
  await dbConnect();
  let sent = 0;
  for (const e of (await events(now, new Date(+now + GAME_LEAD_H * 3600_000))).filter((e) => isDue(e.start, e.lead, now))) {
    // Claim the event first: a second runner hits the unique key and skips it.
    try { await Reminder.create({ key: e.key }); } catch { continue; }
    const url = siteUrl() + e.path, when = timeLeft(+e.start - +now);
    for (const u of await recipients(e.teamId, e.ev)) {
      await sendPush(String(u._id), { title: `${when}: ${e.title}`, body: e.body, url }).catch((err) => console.error("push", err));
      if (u.emailAlarms !== false) {
        await sendEmail(alarmEmail(u, e, url, when)).catch((err) => console.error("alarm email", err));
      }
      sent++;
    }
  }
  return sent;
}

/** "In 4 hours", "In 1 h 50 min": rounded to 5 minutes so a late runner still tells the truth. */
export function timeLeft(ms: number) {
  const m = Math.max(5, Math.round(ms / 300_000) * 5), h = Math.floor(m / 60), r = m % 60;
  return !h ? `In ${r} min` : !r ? `In ${h} hour${h > 1 ? "s" : ""}` : `In ${h} h ${r} min`;
}

/** Alarm email: a dark header with the countdown, the event, and one button. */
export function alarmEmail(u: { email: string; name: string }, e: { title: string; body: string }, url: string, when: string) {
  return {
    to: u.email, subject: `${when}: ${e.title}`,
    text: `Hi ${u.name},\n\n${when}: ${e.body}\n\nOpen the plan: ${url}\n\nTurn alarms off in Sports Draw under Settings.`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;background:#f5f7fa;padding:24px">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
<div style="background:#0f172a;color:#fff;padding:20px 24px"><div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#93c5fd;font-weight:700">${when}</div>
<div style="font-size:20px;font-weight:700;margin-top:6px">${esc(e.title)}</div></div>
<div style="padding:20px 24px;color:#0f172a;font-size:15px;line-height:1.5"><p style="margin:0 0 6px">Hi ${esc(u.name)},</p><p style="margin:0 0 18px">${esc(e.body)}</p>
<a href="${url}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;padding:11px 18px;border-radius:10px">Open the plan</a>
<p style="margin:20px 0 0;color:#64748b;font-size:12px">Turn alarms off in Sports Draw under Settings.</p></div></div></div>`,
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Tells the team's players and parents right away, e.g. when a practice moves or is cancelled. */
export async function notifyTeam(teamId: string, msg: { title: string; body: string; path: string }) {
  const url = siteUrl() + msg.path;
  for (const u of await recipients(teamId)) {
    await sendPush(String(u._id), { title: msg.title, body: msg.body, url }).catch((err) => console.error("push", err));
    if (u.emailAlarms !== false) await sendEmail(alarmEmail(u, msg, url, "Schedule change")).catch((err) => console.error("change email", err));
  }
}
