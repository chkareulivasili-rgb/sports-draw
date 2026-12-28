import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, startSession } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { origin } from "@/lib/email";
import { googleOn, googleProfile, SPORTS_COOKIE, STATE_COOKIE } from "@/lib/google";
import { linkByEmail } from "@/lib/invites";
import { User } from "@/lib/models";
import { cleanSports } from "@/lib/sports";

/** Google sends the visitor back here: sign in, or create the account on first visit. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const state = jar.get(STATE_COOKIE)?.value;
  const sports = cleanSports((jar.get(SPORTS_COOKIE)?.value ?? "").split(","));
  jar.delete(STATE_COOKIE);
  jar.delete(SPORTS_COOKIE);
  const code = url.searchParams.get("code");
  if (!googleOn() || !code || !state || url.searchParams.get("state") !== state) redirect("/sign-in?google=failed");

  let profile;
  try {
    profile = await googleProfile(code, `${await origin()}/api/auth/google/callback`);
  } catch (e) {
    console.error("google sign-in", e);
    redirect("/sign-in?google=failed");
  }

  await dbConnect();
  let user = await User.findOne({ $or: [{ googleId: profile.googleId }, { email: profile.email }] });
  const isNew = !user;
  if (user) {
    // Google confirmed the email, so an existing password account with it is the same person.
    if (!user.googleId || !user.emailVerifiedAt) {
      await User.updateOne({ _id: user._id }, { $set: { googleId: profile.googleId, emailVerifiedAt: user.emailVerifiedAt ?? new Date() } });
      await linkByEmail(user._id, user.email);
    }
  } else {
    user = await User.create({
      name: profile.name, email: profile.email, googleId: profile.googleId, emailVerifiedAt: new Date(), sports,
      // No password: this account signs in with Google. A random hash keeps password sign-in closed.
      passwordHash: await hashPassword(randomBytes(32).toString("hex")),
    });
    await linkByEmail(user._id, user.email);
  }
  await startSession(String(user._id), user.tokenVersion);
  redirect(isNew ? "/onboarding" : "/dashboard");
}
