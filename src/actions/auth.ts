"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SPORTS_COOKIE } from "@/lib/google";
import { endSession, getCurrentUser, hashPassword, requireUser, startSession, verifyPassword } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { mailOff, sendVerifyEmail } from "@/lib/email";
import { linkByEmail } from "@/lib/invites";
import { Academy, Membership, User } from "@/lib/models";
import { cleanSports } from "@/lib/sports";

export type FormState = { error?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const name = str(form, "name");
  const email = str(form, "email").toLowerCase();
  const password = str(form, "password");
  if (!name || !email.includes("@")) return { error: "Enter your name and a valid email." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  const sports = cleanSports(form.getAll("sports").map(String));
  if (!sports.length) return { error: "Pick at least one sport." };
  await dbConnect();
  if (await User.exists({ email })) return { error: "An account with this email already exists." };
  const user = await User.create({ name, email, sports, passwordHash: await hashPassword(password), emailVerifiedAt: mailOff() ? new Date() : undefined });
  await startSession(String(user._id), user.tokenVersion);
  if (mailOff()) {
    // No email service yet: the account is confirmed now, so link invites right away.
    await linkByEmail(user._id, email);
    redirect("/onboarding");
  }
  // Invites link only after the email is confirmed, so nobody can claim someone else's address.
  try {
    await sendVerifyEmail({ id: String(user._id), name, email });
    await User.updateOne({ _id: user._id }, { $set: { verifySentAt: new Date() } });
  } catch (e) {
    console.error("sign-up email failed", e); // the banner offers "Send again"
  }
  redirect("/onboarding");
}

export async function resendVerification(): Promise<FormState> {
  const user = await requireUser();
  if (user.emailVerified) return;
  const doc = await User.findById(user.id).lean();
  if (doc?.verifySentAt && Date.now() - +doc.verifySentAt < 60_000) return { error: "wait a minute before asking again" };
  await sendVerifyEmail(user);
  await User.updateOne({ _id: user.id }, { $set: { verifySentAt: new Date() } });
}

export async function saveSports(form: FormData) {
  const user = await requireUser();
  const sports = cleanSports(form.getAll("sports").map(String));
  if (!sports.length) return { error: "pick at least one sport" };
  await User.updateOne({ _id: user.id }, { $set: { sports } });
  revalidatePath("/", "layout");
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

/** "Sign up with Google": remembers the ticked sports for the new account, then goes to Google. */
export async function startGoogle(form: FormData) {
  const sports = cleanSports(form.getAll("sports").map(String));
  if (!sports.length) redirect("/sign-up?need=sports");
  (await cookies()).set(SPORTS_COOKIE, sports.join(","), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  redirect("/api/auth/google");
}
