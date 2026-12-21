"use server";
import { randomBytes } from "crypto";
import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeamEdit } from "@/lib/access";
import { requireStaff } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { addDays, parseYmd, relDay, ymd } from "@/lib/dates";
import { isGame } from "@/lib/sports";
import { after } from "next/server";
import { at, notifyTeam } from "@/lib/reminders";
import { gameEvent, gamePath, practiceEvent } from "@/lib/events";
import {
  Academy, Membership, MonthlyPlan, Player, Practice, Ride, Rsvp, Team, User, WeeklyPlan, YearlyProgram,
} from "@/lib/models";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** Ids arrive from the client: a malformed one would make Mongoose throw a CastError (500). */
const mustId = (...ids: string[]) => { if (!ids.every(isValidObjectId)) throw new Error("Not found"); };
const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
/** "HH:MM", 24-hour. Alarms and calendars need a real time. */
const isHm = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

export async function createTeam(form: FormData) {
  const user = await requireStaff();
  await dbConnect();
  const name = str(form, "name").slice(0, 60);
  if (!name) return;
  const team = await Team.create({
    academyId: user.academyId,
    name,
    sport: str(form, "sport") || "Football",
    season: str(form, "season"),
    color: str(form, "color") || "#3b5bdb",
    coachIds: [user.id],
  });
  redirect(`/teams/${team._id}`);
}

/** Coaches name their teams however they like. */
export async function renameTeam(teamId: string, form: FormData) {
  await requireTeamEdit(teamId);
  const name = str(form, "name").slice(0, 60);
  if (!name) return { error: "Enter a team name" };
  await Team.updateOne({ _id: teamId }, { $set: { name } });
  revalidatePath(`/teams/${teamId}`);
  revalidatePath("/dashboard");
}

export async function addPlayer(teamId: string, form: FormData) {
  const { team } = await requireTeamEdit(teamId);
  const email = str(form, "email").toLowerCase() || undefined;
  const parentEmails = str(form, "parentEmails").toLowerCase().split(/[,\s]+/).filter((e) => e.includes("@"));
  const birthDate = str(form, "birthDate");
  if (!str(form, "firstName") || !isYmd(birthDate)) return { error: "First name and birth date are required" };
  // Only confirmed accounts link now; others link when they confirm their email (see /verify).
  const linkedPlayer = email ? await User.findOne({ email, emailVerifiedAt: { $ne: null } }).lean() : null;
  const parents = parentEmails.length ? await User.find({ email: { $in: parentEmails }, emailVerifiedAt: { $ne: null } }).lean() : [];
  await Player.create({
    academyId: team.academyId,
    teamIds: [team._id],
    firstName: str(form, "firstName"),
    lastName: str(form, "lastName"),
    birthDate: parseYmd(birthDate),
    email,
    parentEmails,
    userId: linkedPlayer?._id,
    parentUserIds: parents.map((p) => p._id),
  });
  revalidatePath(`/teams/${teamId}`);
}

export async function removePlayer(teamId: string, playerId: string) {
  mustId(playerId);
  await requireTeamEdit(teamId);
  await Player.updateOne({ _id: playerId }, { $pull: { teamIds: teamId } });
  revalidatePath(`/teams/${teamId}`);
}

export async function createPractice(teamId: string, form: FormData) {
  const { team } = await requireTeamEdit(teamId);
  if (!isYmd(str(form, "date"))) throw new Error("Pick a date for the practice");
  const startTime = str(form, "startTime") || "17:00", endTime = str(form, "endTime") || "18:30";
  if (!isHm(startTime) || !isHm(endTime)) throw new Error("Pick a start and end time");
  const first = parseYmd(str(form, "date"));
  const weeks = Math.min(Math.max(1, Number(str(form, "repeat")) || 1), 26);
  const docs = await Practice.insertMany(
    Array.from({ length: weeks }, (_, i) => ({
      teamId: team._id,
      date: new Date(first.getFullYear(), first.getMonth(), first.getDate() + i * 7),
      startTime,
      endTime,
      location: str(form, "location"),
    })),
  );
  redirect(`/teams/${teamId}/practices/${docs[0]._id}`);
}

/** Copies a practice (goals, drills, place, time) to the same weekday next week. */
export async function duplicatePractice(teamId: string, practiceId: string) {
  mustId(practiceId);
  await requireTeamEdit(teamId);
  const p = await Practice.findOne({ _id: practiceId, teamId }).lean();
  if (!p) throw new Error("Practice not found");
  const d = new Date(p.date);
  const copy = await Practice.create({
    teamId, date: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7),
    startTime: p.startTime, endTime: p.endTime, location: p.location, goals: p.goals, blocks: p.blocks,
  });
  redirect(`/teams/${teamId}/practices/${copy._id}`);
}

type PracticeInput = {
  date: string; startTime: string; endTime: string; location: string; goals: string[];
  blocks: { phase: string; drillId?: string; title: string; durationMin: number; notes: string }[];
  attendance: { playerId: string; status: string }[];
};

export async function savePractice(teamId: string, practiceId: string, data: PracticeInput) {
  mustId(practiceId);
  await requireTeamEdit(teamId);
  if (!isYmd(data.date)) return { error: "Pick a date for the practice" };
  if (!isHm(data.startTime) || !isHm(data.endTime)) return { error: "Pick a start and end time" };
  const before = await Practice.findOne({ _id: practiceId, teamId }).lean();
  await Practice.updateOne(
    { _id: practiceId, teamId },
    {
      $set: {
        date: parseYmd(data.date),
        startTime: data.startTime,
        endTime: data.endTime,
        location: data.location,
        goals: data.goals.filter(Boolean),
        blocks: data.blocks.map((b) => ({ ...b, drillId: b.drillId || undefined, durationMin: Number(b.durationMin) || 0 })),
        attendance: data.attendance.filter((a) => a.status),
      },
    },
  );
  revalidatePath(`/teams/${teamId}`);
  if (before && ymd(before.date) !== data.date) await Rsvp.deleteMany({ event: practiceEvent(practiceId) });
  if (before && (ymd(before.date) !== data.date || before.startTime !== data.startTime || before.location !== data.location)) {
    const was = at(before.date, before.startTime), now = at(parseYmd(data.date), data.startTime);
    // Only practices still ahead matter to families.
    if (Math.max(+was, +now) > Date.now()) {
      const team = await Team.findById(teamId, { name: 1 }).lean();
      const when = `${relDay(now)} ${data.startTime}`;
      after(() => notifyTeam(teamId, {
        title: `Practice changed · ${team?.name ?? "Your team"}`,
        body: `Now ${when}${data.location ? ` at ${data.location}` : ""} (was ${relDay(was)} ${before.startTime}${before.location && before.location !== data.location ? ` at ${before.location}` : ""}).`,
        path: `/teams/${teamId}/practices/${practiceId}`,
      }));
    }
  }
  return { ok: true };
}

export async function deletePractice(teamId: string, practiceId: string) {
  mustId(practiceId);
  await requireTeamEdit(teamId);
  const gone = await Practice.findOneAndDelete({ _id: practiceId, teamId }).lean();
  if (gone) {
    await Promise.all([Rsvp.deleteMany({ event: practiceEvent(practiceId) }), Ride.deleteMany({ event: practiceEvent(practiceId) })]);
    if (+at(gone.date, gone.startTime) > Date.now()) {
      const team = await Team.findById(teamId, { name: 1 }).lean();
      after(() => notifyTeam(teamId, {
        title: `Practice cancelled · ${team?.name ?? "Your team"}`,
        body: `${relDay(gone.date)} ${gone.startTime}${gone.location ? ` at ${gone.location}` : ""} is cancelled.`,
        path: `/teams/${teamId}?tab=practices`,
      }));
    }
  }
  redirect(`/teams/${teamId}?tab=practices`);
}

export async function saveWeeklyPlan(teamId: string, weekStart: string, form: FormData) {
  await requireTeamEdit(teamId);
  const KINDS = ["training", "game", "tournament", "recovery", "fitness", "video", "shootaround", "off"];
  const days = Array.from({ length: 7 }, (_, day) => {
    const kind = str(form, `kind${day}`), load = Number(str(form, `load${day}`));
    return {
      day, focus: str(form, `focus${day}`), notes: str(form, `notes${day}`),
      kind: KINDS.includes(kind) ? kind : undefined,
      opponent: str(form, `opp${day}`) || undefined,
      place: str(form, `place${day}`).slice(0, 120) || undefined,
      time: isHm(str(form, `time${day}`)) ? str(form, `time${day}`) : undefined,
      load: str(form, `load${day}`) !== "" && load >= 0 && load <= 3 ? load : undefined,
    };
  });
  const before = await WeeklyPlan.findOne({ teamId, weekStart }).lean();
  await WeeklyPlan.updateOne(
    { teamId, weekStart },
    { $set: { days, publishedAt: new Date() } },
    { upsert: true },
  );
  revalidatePath(`/teams/${teamId}`);
  // Families hear about games that moved or were called off, if they were still ahead.
  const today = ymd(new Date());
  const changes = (before?.days ?? []).flatMap((old) => {
    const date = ymd(addDays(parseYmd(weekStart), old.day ?? 0));
    const now = days[old.day ?? 0];
    if (!isGame(old.kind) || date < today) return [];
    if (!isGame(now?.kind)) return [{ date, cancelled: true, old, now }];
    if ((old.time ?? "") !== (now.time ?? "") || (old.place ?? "") !== (now.place ?? "")) return [{ date, cancelled: false, old, now }];
    return [];
  });
  if (changes.length) {
    const team = await Team.findById(teamId, { name: 1 }).lean();
    for (const c of changes) {
      if (c.cancelled) await Promise.all([Rsvp.deleteMany({ event: gameEvent(teamId, c.date) }), Ride.deleteMany({ event: gameEvent(teamId, c.date) })]);
      const day = relDay(parseYmd(c.date));
      after(() => notifyTeam(teamId, c.cancelled ? {
        title: `Game cancelled · ${team?.name ?? "Your team"}`,
        body: `The game on ${day}${c.old.opponent ? ` vs ${c.old.opponent}` : ""} is off.`,
        path: `/teams/${teamId}?tab=weekly&week=${weekStart}`,
      } : {
        title: `Game changed · ${team?.name ?? "Your team"}`,
        body: `${day}${c.now.opponent ? ` vs ${c.now.opponent}` : ""}: now ${c.now.time ? `at ${c.now.time}` : "time to be announced"}${c.now.place ? `, ${c.now.place}` : ""} (was ${c.old.time || "no time"}${c.old.place && c.old.place !== c.now.place ? `, ${c.old.place}` : ""}).`,
        path: gamePath(teamId, c.date),
      }));
    }
  }
}

export async function saveMonthlyPlan(teamId: string, month: string, form: FormData) {
  await requireTeamEdit(teamId);
  await MonthlyPlan.updateOne(
    { teamId, month },
    { $set: { focus: str(form, "focus"), goals: lines(str(form, "goals")), notes: str(form, "notes"), publishedAt: new Date() } },
    { upsert: true },
  );
  revalidatePath(`/teams/${teamId}`);
}

export async function saveYearlyProgram(teamId: string, season: string, form: FormData) {
  await requireTeamEdit(teamId);
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    theme: str(form, `theme${i}`),
    goals: lines(str(form, `goals${i}`)),
    keySkills: lines(str(form, `skills${i}`)),
  }));
  await YearlyProgram.updateOne({ teamId, season }, { $set: { months } }, { upsert: true });
  revalidatePath(`/teams/${teamId}`);
}

export async function setShareLink(teamId: string, enabled: boolean) {
  await requireTeamEdit(teamId);
  await Team.updateOne(
    { _id: teamId },
    enabled ? { $set: { shareToken: randomBytes(12).toString("base64url") } } : { $unset: { shareToken: 1 } },
  );
  revalidatePath(`/teams/${teamId}`);
}

export async function addCoach(form: FormData) {
  const user = await requireStaff();
  if (user.role !== "admin") throw new Error("Only academy admins can add coaches");
  const email = str(form, "email").toLowerCase();
  if (!email.includes("@")) return { error: "Enter an email address" };
  // An unconfirmed account stays a pending invite until its owner confirms the email.
  const existing = await User.findOne({ email, emailVerifiedAt: { $ne: null } }).lean();
  if (existing) {
    const m = await Membership.findOne({ userId: existing._id }).lean();
    if (m && String(m.academyId) !== String(user.academyId)) return { error: "That person already belongs to another academy" };
    if (!m) await Membership.create({ userId: existing._id, academyId: user.academyId, role: "coach" });
  } else {
    await Academy.updateOne({ _id: user.academyId }, { $addToSet: { pendingCoachEmails: email } });
  }
  revalidatePath("/academy");
}

export async function assignCoach(teamId: string, form: FormData) {
  const user = await requireStaff();
  if (user.role !== "admin") throw new Error("Only academy admins can assign coaches");
  const coachId = str(form, "coachId");
  if (!coachId) return;
  mustId(coachId, teamId);
  const m = await Membership.findOne({ userId: coachId, academyId: user.academyId }).lean();
  if (!m) return;
  await Team.updateOne({ _id: teamId, academyId: user.academyId }, { $addToSet: { coachIds: coachId } });
  revalidatePath("/academy");
}

export async function unassignCoach(teamId: string, coachId: string) {
  const user = await requireStaff();
  if (user.role !== "admin") throw new Error("Only academy admins can change coaches");
  await Team.updateOne({ _id: teamId, academyId: user.academyId }, { $pull: { coachIds: coachId } });
  revalidatePath("/academy");
}
