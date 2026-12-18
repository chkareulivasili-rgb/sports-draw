import "server-only";
import { Academy, Membership, Player } from "./models";

/** Links player and parent records, and pending coach invites, to a user by email. Call only for a confirmed email. */
export async function linkByEmail(userId: unknown, email: string) {
  await Player.updateMany({ email, userId: { $exists: false } }, { $set: { userId } });
  await Player.updateMany({ parentEmails: email }, { $addToSet: { parentUserIds: userId } });
  const academy = await Academy.findOne({ pendingCoachEmails: email });
  if (academy && !(await Membership.exists({ userId }))) {
    await Membership.create({ userId, academyId: academy._id, role: "coach" });
    await Academy.updateOne({ _id: academy._id }, { $pull: { pendingCoachEmails: email } });
  }
}
