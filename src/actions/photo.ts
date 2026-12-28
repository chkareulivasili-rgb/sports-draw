"use server";
import { isValidObjectId, type Model } from "mongoose";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { canEditTeam } from "@/lib/access";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { deletePhoto, photoProblem, photosOn, uploadPhoto } from "@/lib/cloudinary";
import { Academy, Player, Team, User } from "@/lib/models";

export type PhotoKind = "me" | "academy" | "player";

// Enough for a coach adding a whole team's photos in one go.
const MAX_UPLOADS = 30;
const WINDOW_MIN = 10;

/** Counts one upload for this user; false when they reached the limit. One atomic update, so parallel requests cannot slip past. */
async function mayUpload(userId: string) {
  const now = new Date();
  const res = await User.updateOne(
    { _id: userId, $or: [{ [`photoUploads.${MAX_UPLOADS - 1}`]: { $exists: false } }, { "photoUploads.0": { $lt: new Date(+now - WINDOW_MIN * 60_000) } }] },
    { $push: { photoUploads: { $each: [now], $slice: -MAX_UPLOADS } } },
  );
  return res.modifiedCount === 1;
}

/** The record whose photo the signed-in user may change, or null. */
async function target(user: CurrentUser, kind: PhotoKind, playerId?: string) {
  if (kind === "me") return { model: User, id: user.id };
  if (kind === "academy") return user.role === "admin" && user.academyId ? { model: Academy, id: user.academyId } : null;
  if (kind !== "player" || !isValidObjectId(playerId)) return null;
  const player = await Player.findById(playerId).lean();
  if (!player) return null;
  // The player, their parents, and whoever may edit one of their teams.
  const own = [player.userId, ...player.parentUserIds].some((u) => String(u) === user.id);
  const teams = own ? [] : await Team.find({ _id: { $in: player.teamIds } }).lean();
  return own || teams.some((t) => canEditTeam(user, t)) ? { model: Player, id: String(player._id) } : null;
}

/** Saves the "photo" file as the new picture; without a file, removes the current one. */
export async function savePhoto(kind: PhotoKind, playerId: string | undefined, form: FormData) {
  const user = await requireUser();
  const to = await target(user, kind, playerId);
  if (!to) return { error: "you cannot change this photo" };
  if (!photosOn()) return { error: "photo uploads are not set up yet" };
  const file = form.get("photo");
  let photo: string | undefined;
  if (file !== null) {
    if (!(file instanceof File) || !file.size) return { error: "pick an image file" };
    const problem = await photoProblem(file);
    if (problem) return { error: problem };
    if (!(await mayUpload(user.id))) return { error: `too many photo uploads. Try again in ${WINDOW_MIN} minutes` };
    try {
      photo = await uploadPhoto(file);
    } catch (e) {
      console.error("photo upload failed", e);
      return { error: "the photo service did not accept this image" };
    }
  }
  // Returns the record as it was before, so the replaced picture can be deleted.
  const before = await (to.model as unknown as Model<{ photo?: string }>)
    .findOneAndUpdate({ _id: to.id }, photo ? { $set: { photo } } : { $unset: { photo: 1 } }).lean();
  const old = before?.photo;
  if (old) after(() => deletePhoto(old).catch((e) => console.error("old photo not deleted", old, e)));
  revalidatePath("/", "layout");
}
