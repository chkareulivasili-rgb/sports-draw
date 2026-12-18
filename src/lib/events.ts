import "server-only";
import { isValidObjectId } from "mongoose";
import { addDays, mondayOf, parseYmd, ymd } from "./dates";
import { Practice, WeeklyPlan } from "./models";
import { isGame } from "./sports";

/** Replies and carpools hang off an event: a practice or a game day (game days have no id of their own). */
export const practiceEvent = (id: unknown) => `p:${id}`;
export const gameEvent = (teamId: unknown, date: string) => `g:${teamId}:${date}`;
export const gamePath = (teamId: unknown, date: string) => `/teams/${teamId}/games/${date}`;

export type GameDay = { teamId: string; date: string; kind: string; opponent: string; time: string; place: string; notes: string };

/** Game and tournament days of published weekly plans between two dates. */
export async function gameDays(teamIds: unknown[], from: Date, to: Date): Promise<GameDay[]> {
  const weeks: string[] = [];
  for (let w = mondayOf(from); w <= to; w = addDays(w, 7)) weeks.push(ymd(w));
  const plans = await WeeklyPlan.find({ teamId: { $in: teamIds }, weekStart: { $in: weeks }, publishedAt: { $ne: null } }).lean();
  return plans.flatMap((pl) => pl.days.filter((d) => isGame(d.kind)).map((d) => ({
    teamId: String(pl.teamId), date: ymd(addDays(parseYmd(pl.weekStart), d.day ?? 0)),
    kind: d.kind!, opponent: d.opponent ?? "", time: d.time ?? "", place: d.place ?? "", notes: d.notes ?? "",
  }))).filter((g) => g.date >= ymd(from) && g.date <= ymd(to)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

export async function gameDay(teamId: string, date: string) {
  if (!isValidObjectId(teamId) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const d = parseYmd(date);
  return (await gameDays([teamId], d, d))[0] ?? null;
}

/** The team behind an event key and the page where families act on it; null if it no longer exists. */
export async function resolveEvent(event: string) {
  const [type, a, b] = event.split(":");
  if (type === "p" && isValidObjectId(a)) {
    const p = await Practice.findById(a, { teamId: 1 }).lean();
    return p ? { teamId: String(p.teamId), path: `/teams/${p.teamId}/practices/${a}` } : null;
  }
  if (type === "g" && b) {
    const g = await gameDay(a, b);
    return g ? { teamId: g.teamId, path: gamePath(g.teamId, g.date) } : null;
  }
  return null;
}
