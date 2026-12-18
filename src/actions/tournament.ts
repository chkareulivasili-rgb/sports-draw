"use server";
import { isValidObjectId } from "mongoose";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { parseYmd } from "@/lib/dates";
import { Team, Tournament } from "@/lib/models";
import { drawGroups, roundRobin } from "@/lib/tournament";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function ownTournament(id: string) {
  if (!isValidObjectId(id)) throw new Error("Tournament not found");
  const user = await requireStaff();
  await dbConnect();
  const t = await Tournament.findOne({ _id: id, organizerAcademyId: user.academyId });
  if (!t) throw new Error("Only the organizing academy can change this tournament");
  return t;
}

export async function createTournament(form: FormData) {
  const user = await requireStaff();
  await dbConnect();
  const name = str(form, "name");
  if (!name) return;
  const t = await Tournament.create({
    organizerAcademyId: user.academyId,
    createdBy: user.id,
    name,
    sport: str(form, "sport") || "Football",
    startDate: str(form, "startDate") ? parseYmd(str(form, "startDate")) : undefined,
    groupCount: Math.max(1, Number(str(form, "groupCount")) || 2),
  });
  redirect(`/tournaments/${t._id}`);
}

export async function addTournamentTeam(id: string, form: FormData) {
  const t = await ownTournament(id);
  const teamId = str(form, "teamId");
  if (t.status !== "draft") return { error: "The draw has already been made" };
  if (!isValidObjectId(teamId) || !(await Team.exists({ _id: teamId }))) return { error: "Pick a team" };
  await Tournament.updateOne({ _id: id }, { $addToSet: { teamIds: teamId } });
  revalidatePath(`/tournaments/${id}`);
}

export async function removeTournamentTeam(id: string, teamId: string) {
  const t = await ownTournament(id);
  if (t.status !== "draft") return;
  await Tournament.updateOne({ _id: id }, { $pull: { teamIds: teamId } });
  revalidatePath(`/tournaments/${id}`);
}

export async function runDraw(id: string, form: FormData) {
  const t = await ownTournament(id);
  if (t.status !== "draft") return; // a stale tab must not redo a drawn tournament and wipe results
  const teamIds = t.teamIds.map(String);
  const groupCount = Math.min(Math.max(1, Number(str(form, "groupCount")) || t.groupCount), Math.max(1, Math.floor(teamIds.length / 2)));
  if (teamIds.length < 2) return;
  // Pots: every team gets a pot number (1 = strongest). Empty = no seeding.
  const potOf = (tid: string) => Number(str(form, `pot_${tid}`)) || 0;
  const potNums = [...new Set(teamIds.map(potOf).filter(Boolean))].sort();
  const pots = potNums.length
    ? [...potNums.map((p) => teamIds.filter((x) => potOf(x) === p)), teamIds.filter((x) => !potOf(x))].filter((p) => p.length)
    : undefined;
  const groups = drawGroups(teamIds, groupCount, pots);
  const fixtures = groups.flatMap((g, gi) =>
    roundRobin(g.teamIds).map((f) => ({ groupIndex: gi, round: f.round, homeTeamId: f.home, awayTeamId: f.away })),
  );
  await Tournament.updateOne({ _id: id }, { $set: { groups, fixtures, groupCount, status: "drawn" } });
  redirect(`/tournaments/${id}?reveal=1`);
}

export async function resetDraw(id: string) {
  await ownTournament(id);
  await Tournament.updateOne({ _id: id }, { $set: { groups: [], fixtures: [], status: "draft" } });
  revalidatePath(`/tournaments/${id}`);
}

export async function saveResults(id: string, form: FormData) {
  const t = await ownTournament(id);
  t.fixtures.forEach((f) => {
    const fid = String(f._id);
    const h = str(form, `h_${fid}`);
    const a = str(form, `a_${fid}`);
    // A result needs both scores; a one-sided entry counts as not played.
    const played = h !== "" && a !== "";
    f.homeScore = played ? Math.max(0, Number(h)) : undefined;
    f.awayScore = played ? Math.max(0, Number(a)) : undefined;
  });
  await t.save();
  revalidatePath(`/tournaments/${id}`);
}
