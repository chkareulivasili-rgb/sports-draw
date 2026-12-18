"use server";
import { revalidatePath } from "next/cache";
import { isValidObjectId } from "mongoose";
import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { resolveEvent } from "@/lib/events";
import { Player, Ride, Rsvp } from "@/lib/models";

const str = (f: FormData, k: string, max = 80) => String(f.get(k) ?? "").trim().slice(0, max);

/** The event plus the signed-in user's own children (or themself) on its team. */
async function myFamilyAt(event: string) {
  const user = await requireUser();
  await dbConnect();
  const ev = await resolveEvent(String(event));
  if (!ev) throw new Error("This practice or game no longer exists");
  const kids = await Player.find({ teamIds: ev.teamId, $or: [{ userId: user.id }, { parentUserIds: user.id }] }).lean();
  return { user, ev, kids };
}

async function myKid(event: string, playerId: string) {
  const f = await myFamilyAt(event);
  const kid = f.kids.find((k) => String(k._id) === playerId);
  if (!kid) throw new Error("This player is not yours");
  return { ...f, kid };
}

const done = (ev: { path: string }) => {
  revalidatePath(ev.path);
  revalidatePath("/dashboard");
};

/** "Going" / "Can't go" for one child. Sending the same answer again clears it. */
export async function setRsvp(event: string, playerId: string, status: "yes" | "no") {
  const { user, ev, kid } = await myKid(event, playerId);
  if (status !== "yes" && status !== "no") return { error: "Pick going or can't go" };
  const old = await Rsvp.findOne({ event, playerId: kid._id }).lean();
  if (old?.status === status) await Rsvp.deleteOne({ _id: old._id });
  else await Rsvp.updateOne({ event, playerId: kid._id }, { $set: { status, by: user.id } }, { upsert: true });
  done(ev);
}

export async function offerRide(event: string, form: FormData) {
  const { user, ev, kids } = await myFamilyAt(event);
  if (!kids.length) return { error: "Only families on this team can offer rides" };
  const seats = Number(form.get("seats"));
  if (!(seats >= 1 && seats <= 8)) return { error: "Seats must be 1 to 8" };
  await Ride.create({
    event, kind: "offer", userId: user.id, userName: user.name.split(" ")[0],
    seats, from: str(form, "from"), contact: str(form, "contact", 40),
  });
  done(ev);
}

export async function askRide(event: string, form: FormData) {
  const { user, ev, kid } = await myKid(event, str(form, "playerId", 30));
  if (await Ride.exists({ event, kind: "ask", "riders.playerId": kid._id })) return { error: `${kid.firstName} already asked` };
  await Ride.create({
    event, kind: "ask", userId: user.id, userName: user.name.split(" ")[0],
    from: str(form, "from"), contact: str(form, "contact", 40),
    riders: [{ playerId: kid._id, name: kid.firstName, userId: user.id }],
  });
  done(ev);
}

/** Puts a child in a driver's car; their ride request, if any, is closed. */
export async function joinRide(rideId: string, playerId: string) {
  if (!isValidObjectId(rideId)) return { error: "Ride not found" };
  const ride = await Ride.findById(rideId).lean();
  if (!ride || ride.kind !== "offer") return { error: "Ride not found" };
  const { user, ev, kid } = await myKid(String(ride.event), playerId);
  // Seat check and insert in one update, so two parents can't take the last seat.
  const res = await Ride.updateOne(
    { _id: rideId, "riders.playerId": { $ne: kid._id }, $expr: { $lt: [{ $size: "$riders" }, "$seats"] } },
    { $push: { riders: { playerId: kid._id, name: kid.firstName, userId: user.id } } },
  );
  if (!res.modifiedCount) return { error: "No seat left" };
  await Ride.deleteMany({ event: ride.event, kind: "ask", "riders.playerId": kid._id });
  done(ev);
}

export async function leaveRide(rideId: string, playerId: string) {
  if (!isValidObjectId(rideId)) return { error: "Ride not found" };
  const ride = await Ride.findById(rideId).lean();
  if (!ride) return { error: "Ride not found" };
  const { ev, kid } = await myKid(String(ride.event), playerId);
  await Ride.updateOne({ _id: rideId }, { $pull: { riders: { playerId: kid._id } } });
  done(ev);
}

/** Removes your own offer or request. */
export async function cancelRide(rideId: string) {
  const user = await requireUser();
  if (!isValidObjectId(rideId)) return { error: "Ride not found" };
  const ride = await Ride.findOneAndDelete({ _id: rideId, userId: user.id }).lean();
  const ev = ride && (await resolveEvent(ride.event));
  if (ev) done(ev);
}
