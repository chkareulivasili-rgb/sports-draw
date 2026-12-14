"use server";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTeamEdit } from "@/lib/access";
import { requireStaff } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { parseYmd } from "@/lib/dates";
import {
  Academy, Membership, MonthlyPlan, Player, Practice, Team, User, WeeklyPlan, YearlyProgram,
} from "@/lib/models";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

export async function createTeam(form: FormData) {
  const user = await requireStaff();
  await dbConnect();
  const name = str(form, "name");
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

export async function addPlayer(teamId: string, form: FormData) {
  const { team } = await requireTeamEdit(teamId);
  const email = str(form, "email").toLowerCase() || undefined;
  const parentEmails = str(form, "parentEmails").toLowerCase().split(/[,\s]+/).filter((e) => e.includes("@"));
  const birthDate = str(form, "birthDate");
  if (!str(form, "firstName") || !birthDate) return;
  const linkedPlayer = email ? await User.findOne({ email }).lean() : null;
  const parents = parentEmails.length ? await User.find({ email: { $in: parentEmails } }).lean() : [];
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
  await requireTeamEdit(teamId);
  await Player.updateOne({ _id: playerId }, { $pull: { teamIds: teamId } });
  revalidatePath(`/teams/${teamId}`);
}

export async function createPractice(teamId: string, form: FormData) {
  const { team } = await requireTeamEdit(teamId);
  const p = await Practice.create({
    teamId: team._id,
    date: parseYmd(str(form, "date")),
    startTime: str(form, "startTime") || "17:00",
    endTime: str(form, "endTime") || "18:30",
    location: str(form, "location"),
  });
  redirect(`/teams/${teamId}/practices/${p._id}`);
}

type PracticeInput = {
  date: string; startTime: string; endTime: string; location: string; goals: string[];
  blocks: { phase: string; drillId?: string; title: string; durationMin: number; notes: string }[];
  attendance: { playerId: string; status: string }[];
};

export async function savePractice(teamId: string, practiceId: string, data: PracticeInput) {
  await requireTeamEdit(teamId);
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
  return { ok: true };
}

export async function deletePractice(teamId: string, practiceId: string) {
  await requireTeamEdit(teamId);
  await Practice.deleteOne({ _id: practiceId, teamId });
  redirect(`/teams/${teamId}?tab=practices`);
}

export async function saveWeeklyPlan(teamId: string, weekStart: string, form: FormData) {
  await requireTeamEdit(teamId);
  const days = Array.from({ length: 7 }, (_, day) => ({
    day, focus: str(form, `focus${day}`), notes: str(form, `notes${day}`),
  }));
  await WeeklyPlan.updateOne(
    { teamId, weekStart },
    { $set: { days, publishedAt: new Date() } },
    { upsert: true },
  );
  revalidatePath(`/teams/${teamId}`);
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
  if (!email.includes("@")) return;
  const existing = await User.findOne({ email }).lean();
  if (existing) {
    if (!(await Membership.exists({ userId: existing._id }))) {
      await Membership.create({ userId: existing._id, academyId: user.academyId, role: "coach" });
    }
  } else {
    await Academy.updateOne({ _id: user.academyId }, { $addToSet: { pendingCoachEmails: email } });
  }
  revalidatePath("/academy");
}

export async function assignCoach(teamId: string, form: FormData) {
  const user = await requireStaff();
  if (user.role !== "admin") throw new Error("Only academy admins can assign coaches");
  const coachId = str(form, "coachId");
  const m = await Membership.findOne({ userId: coachId, academyId: user.academyId }).lean();
  if (!m) return;
  await Team.updateOne({ _id: teamId, academyId: user.academyId }, { $addToSet: { coachIds: coachId } });
  revalidatePath("/academy");
}
