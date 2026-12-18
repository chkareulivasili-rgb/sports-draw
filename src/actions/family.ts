"use server";
import { revalidatePath } from "next/cache";
import { isValidObjectId } from "mongoose";
import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { Player, Practice, Ride, Rsvp } from "@/lib/models";

const str = (f: FormData, k: string, max = 80) => String(f.get(k) ?? "").trim().slice(0, max);

/** The practice plus the signed-in user's own children (or themself) on its team. */
async function myFamilyAt(practiceId: string) {
  const user = await requireUser();
  if (!isValidObjectId(practiceId)) throw new Error("Practice not found");
  await dbConnect();
  const practice = await Practice.findById(practiceId).lean();
  if (!practice) throw new Error("Practice not found");
  const kids = await Player.find({ teamIds: practice.teamId, $or: [{ userId: user.id }, { parentUserIds: user.id }] }).lean();
  return { user, practice, kids };
}

async function myKid(practiceId: string, playerId: string) {
  const f = await myFamilyAt(practiceId);
  const kid = f.kids.find((k) => String(k._id) === playerId);
  if (!kid) throw new Error("This player is not yours");
  return { ...f, kid };
}

const done = (p: { _id: unknown; teamId: unknown }) => {
  revalidatePath(`/teams/${p.teamId}/practices/${p._id}`);
  revalidatePath("/dashboard");
};

/** "Going" / "Can't go" for one child. Sending the same answer again clears it. */
export async function setRsvp(practiceId: string, playerId: string, status: "yes" | "no") {
  const { user, practice, kid } = await myKid(practiceId, playerId);
  if (status !== "yes" && status !== "no") return { error: "Pick going or can't go" };
  const old = await Rsvp.findOne({ practiceId, playerId: kid._id }).lean();
  if (old?.status === status) await Rsvp.deleteOne({ _id: old._id });
  else await Rsvp.updateOne({ practiceId, playerId: kid._id }, { $set: { status, by: user.id } }, { upsert: true });
  done(practice);
}

export async function offerRide(practiceId: string, form: FormData) {
  const { user, practice, kids } = await myFamilyAt(practiceId);
  if (!kids.length) return { error: "Only families on this team can offer rides" };
  const seats = Number(form.get("seats"));
  if (!(seats >= 1 && seats <= 8)) return { error: "Seats must be 1 to 8" };
  await Ride.create({
    practiceId, kind: "offer", userId: user.id, userName: user.name.split(" ")[0],
    seats, from: str(form, "from"), contact: str(form, "contact", 40),
  });
  done(practice);
}

export async function askRide(practiceId: string, form: FormData) {
  const { user, practice, kid } = await myKid(practiceId, str(form, "playerId", 30));
  if (await Ride.exists({ practiceId, kind: "ask", "riders.playerId": kid._id })) return { error: `${kid.firstName} already asked` };
  await Ride.create({
    practiceId, kind: "ask", userId: user.id, userName: user.name.split(" ")[0],
    from: str(form, "from"), contact: str(form, "contact", 40),
    riders: [{ playerId: kid._id, name: kid.firstName, userId: user.id }],
  });
  done(practice);
}

/** Puts a child in a driver's car; their ride request, if any, is closed. */
export async function joinRide(rideId: string, playerId: string) {
  if (!isValidObjectId(rideId)) return { error: "Ride not found" };
  const ride = await Ride.findById(rideId).lean();
  if (!ride || ride.kind !== "offer") return { error: "Ride not found" };
  const { user, practice, kid } = await myKid(String(ride.practiceId), playerId);
  // Seat check and insert in one update, so two parents can't take the last seat.
  const res = await Ride.updateOne(
    { _id: rideId, "riders.playerId": { $ne: kid._id }, $expr: { $lt: [{ $size: "$riders" }, "$seats"] } },
    { $push: { riders: { playerId: kid._id, name: kid.firstName, userId: user.id } } },
  );
  if (!res.modifiedCount) return { error: "No seat left" };
  await Ride.deleteMany({ practiceId: ride.practiceId, kind: "ask", "riders.playerId": kid._id });
  done(practice);
}

export async function leaveRide(rideId: string, playerId: string) {
  if (!isValidObjectId(rideId)) return { error: "Ride not found" };
  const ride = await Ride.findById(rideId).lean();
  if (!ride) return { error: "Ride not found" };
  const { practice, kid } = await myKid(String(ride.practiceId), playerId);
  await Ride.updateOne({ _id: rideId }, { $pull: { riders: { playerId: kid._id } } });
  done(practice);
}

/** Removes your own offer or request. */
export async function cancelRide(rideId: string) {
  const user = await requireUser();
  if (!isValidObjectId(rideId)) return { error: "Ride not found" };
  const ride = await Ride.findOneAndDelete({ _id: rideId, userId: user.id }).lean();
  if (ride) done({ _id: ride.practiceId, teamId: (await Practice.findById(ride.practiceId, { teamId: 1 }).lean())?.teamId });
}
