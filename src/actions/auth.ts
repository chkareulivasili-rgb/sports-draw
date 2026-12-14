"use server";
import { redirect } from "next/navigation";
import { endSession, getCurrentUser, hashPassword, requireUser, startSession, verifyPassword } from "@/lib/auth";
import { dbConnect, isDemoMode } from "@/lib/db";
import { Academy, Membership, Player, User } from "@/lib/models";

export type FormState = { error?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Links player and parent records, and pending coach invites, to a user by email. */
async function linkByEmail(userId: unknown, email: string) {
  await Player.updateMany({ email, userId: { $exists: false } }, { $set: { userId } });
  await Player.updateMany({ parentEmails: email }, { $addToSet: { parentUserIds: userId } });
  const academy = await Academy.findOne({ pendingCoachEmails: email });
  if (academy && !(await Membership.exists({ userId }))) {
    await Membership.create({ userId, academyId: academy._id, role: "coach" });
    await Academy.updateOne({ _id: academy._id }, { $pull: { pendingCoachEmails: email } });
  }
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const name = str(form, "name");
  const email = str(form, "email").toLowerCase();
  const password = str(form, "password");
  if (!name || !email.includes("@")) return { error: "Enter your name and a valid email." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  await dbConnect();
  if (await User.exists({ email })) return { error: "An account with this email already exists." };
  const user = await User.create({ name, email, passwordHash: await hashPassword(password) });
  await linkByEmail(user._id, email);
  await startSession(String(user._id), user.tokenVersion);
  redirect((await Membership.exists({ userId: user._id })) ? "/dashboard" : "/onboarding");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = str(form, "email").toLowerCase();
  const password = str(form, "password");
  await dbConnect();
  const user = await User.findOne({ email });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Wrong email or password." };
  }
  await startSession(String(user._id), user.tokenVersion);
  redirect("/dashboard");
}

/** One-click sign-in for demo accounts. Only works with the in-memory demo database. */
export async function demoSignIn(email: string) {
  if (!isDemoMode() || !email.endsWith("@demo.test")) throw new Error("Demo sign-in is disabled");
  await dbConnect();
  const user = await User.findOne({ email });
  if (!user) throw new Error("Demo user not found");
  await startSession(String(user._id), user.tokenVersion);
  redirect("/dashboard");
}

export async function signOut() {
  const user = await getCurrentUser();
  if (user) await User.updateOne({ _id: user.id }, { $inc: { tokenVersion: 1 } });
  await endSession();
  redirect("/");
}

export async function createAcademy(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (user.academyId) redirect("/dashboard");
  const name = str(form, "name");
  if (name.length < 2) return { error: "Enter the academy name." };
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "academy";
  let slug = base;
  for (let i = 2; await Academy.exists({ slug }); i++) slug = `${base}-${i}`;
  const academy = await Academy.create({ name, slug, createdBy: user.id });
  await Membership.create({ userId: user.id, academyId: academy._id, role: "admin" });
  redirect("/dashboard");
}
