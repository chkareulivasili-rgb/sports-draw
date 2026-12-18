import "server-only";
import { addDays, mondayOf, parseYmd, ymd } from "./dates";
import { dbConnect } from "./db";
import { sendEmail, siteUrl } from "./email";
import { Player, Practice, Reminder, Team, User, WeeklyPlan } from "./models";
import { sendPush } from "./push";
import { isGame } from "./sports";

export const GAME_LEAD_H = 4;
export const PRACTICE_LEAD_H = 2;

type Event = { key: string; teamId: string; start: Date; lead: number; title: string; body: string; path: string };

/** Local date + "HH:MM" as a Date (server runs in the academy time zone, see instrumentation.ts). */
export function at(day: Date, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

/** True while the alarm window is open: from `lead` hours before the start until the start. */
export const isDue = (start: Date, leadH: number, now: Date) =>
  now.getTime() >= start.getTime() - leadH * 3600_000 && now < start;

/** Practices and game days starting within the next 4 hours. */
async function upcoming(now: Date): Promise<Event[]> {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const practices = await Practice.find({ date: { $gte: addDays(today, -1), $lte: addDays(today, 1) } }).lean();
  const plans = await WeeklyPlan.find({ weekStart: { $in: [ymd(mondayOf(addDays(today, -1))), ymd(mondayOf(addDays(today, 1)))] }, publishedAt: { $ne: null } }).lean();
  const teams = new Map((await Team.find({ _id: { $in: [...practices.map((p) => p.teamId), ...plans.map((p) => p.teamId)] } }).lean()).map((t) => [String(t._id), t]));
  const events: Event[] = [];
  for (const p of practices) {
    const team = teams.get(String(p.teamId));
    if (!team || !p.startTime) continue;
    const start = at(p.date, p.startTime);
    events.push({
      key: `practice:${p._id}:${start.toISOString()}`, teamId: String(p.teamId), start, lead: PRACTICE_LEAD_H,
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
      const what = d.kind === "tournament" ? "Tournament" : "Game";
      const vs = d.opponent ? ` ${d.kind === "tournament" ? "at" : "vs"} ${d.opponent}` : "";
      events.push({
        key: `game:${pl.teamId}:${start.toISOString()}`, teamId: String(pl.teamId), start, lead: GAME_LEAD_H,
        title: `${what} day · ${team.name}${vs}`,
        body: `${team.name}${vs} starts at ${d.time}.${d.notes ? ` ${d.notes}` : ""}`,
        path: `/teams/${pl.teamId}`,
      });
    }
  }
  return events.filter((e) => isDue(e.start, e.lead, now));
}

/** Players and parents of the team who have an account. */
async function recipients(teamId: string) {
  const players = await Player.find({ teamIds: teamId }).lean();
  const ids = [...new Set(players.flatMap((p) => [p.userId, ...p.parentUserIds]).filter(Boolean).map(String))];
  return User.find({ _id: { $in: ids }, emailVerifiedAt: { $ne: null } }).lean();
}

/** Sends every alarm that is due and not sent yet. Safe to run every minute. */
export async function runReminders(now = new Date()) {
  await dbConnect();
  let sent = 0;
  for (const e of await upcoming(now)) {
    // Claim the event first: a second runner hits the unique key and skips it.
    try { await Reminder.create({ key: e.key }); } catch { continue; }
    const url = siteUrl() + e.path;
    for (const u of await recipients(e.teamId)) {
      await sendPush(String(u._id), { title: e.title, body: e.body, url }).catch((err) => console.error("push", err));
      if (u.emailAlarms !== false) {
        await sendEmail({
          to: u.email, subject: e.title,
          text: `Hi ${u.name},\n\n${e.body}\n\nOpen the plan: ${url}\n\nTurn alarms off in Sports Draw under Alarms.`,
          html: `<p>Hi ${esc(u.name)},</p><p><b>${esc(e.body)}</b></p><p><a href="${url}">Open the plan</a></p><p style="color:#666">Turn alarms off in Sports Draw under Alarms.</p>`,
        }).catch((err) => console.error("alarm email", err));
      }
      sent++;
    }
  }
  return sent;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
