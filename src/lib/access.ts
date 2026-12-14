import "server-only";
import { notFound } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { requireUser, type CurrentUser } from "./auth";
import { dbConnect } from "./db";
import { Player, Team } from "./models";

/** Teams a parent or player can see through their linked player records. */
export async function viewerTeamIds(userId: string) {
  const players = await Player.find({ $or: [{ userId }, { parentUserIds: userId }] }).lean();
  return new Set(players.flatMap((p) => p.teamIds.map(String)));
}

export function canEditTeam(user: CurrentUser, team: { academyId: unknown; coachIds: unknown[] }) {
  if (!user.academyId || String(team.academyId) !== user.academyId) return false;
  return user.role === "admin" || team.coachIds.map(String).includes(user.id);
}

/** Loads a team the current user may see; 404 otherwise. */
export async function getTeamAccess(teamId: string) {
  const user = await requireUser();
  await dbConnect();
  if (!isValidObjectId(teamId)) notFound();
  const team = await Team.findById(teamId).lean();
  if (!team) notFound();
  const canEdit = canEditTeam(user, team);
  const sameAcademy = user.academyId === String(team.academyId);
  if (!canEdit && !sameAcademy && !(await viewerTeamIds(user.id)).has(teamId)) notFound();
  return { user, team, canEdit };
}

export async function requireTeamEdit(teamId: string) {
  const access = await getTeamAccess(teamId);
  if (!access.canEdit) throw new Error("You cannot edit this team");
  return access;
}
