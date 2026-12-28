import "server-only";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { dbConnect } from "./db";
import { Membership, User } from "./models";

const COOKIE = "sd_token";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("JWT_SECRET is not set");
  return new TextEncoder().encode(s || "dev-only-secret-do-not-use-in-production-0123456789");
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export async function startSession(userId: string, tokenVersion: number) {
  const token = await new SignJWT({ v: tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

/** Signed, 24-hour link token proving the holder received mail at this address. */
export const emailToken = (userId: string, email: string) =>
  new SignJWT({ purpose: "verify-email", email }).setProtectedHeader({ alg: "HS256" }).setSubject(userId).setIssuedAt().setExpirationTime("24h").sign(secret());

export async function readEmailToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.purpose === "verify-email" && payload.sub && typeof payload.email === "string" ? { userId: payload.sub, email: payload.email } : null;
  } catch {
    return null;
  }
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  academyId: string | null;
  role: "admin" | "coach" | null; // in their academy
  isAdmin: boolean; // runs the whole system: the admin panel
  emailVerified: boolean;
  sports: string[];
  photo: string | null;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    await dbConnect();
    const user = await User.findById(payload.sub).lean();
    if (!user || user.tokenVersion !== payload.v) return null;
    const m = await Membership.findOne({ userId: user._id }).lean();
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      academyId: m ? String(m.academyId) : null,
      role: (m?.role as CurrentUser["role"]) ?? null,
      isAdmin: user.role === "admin",
      emailVerified: !!user.emailVerifiedAt,
      sports: user.sports ?? [],
      photo: user.photo ?? null,
    };
  } catch {
    return null;
  }
}

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/sign-in");
  return u;
}

/** System admin (User.role), not an academy admin. Others get "not found". Call it in every admin page and action. */
export async function requireAdmin() {
  const u = await requireUser();
  if (!u.isAdmin) notFound();
  return u;
}

/** Academy admin or coach. */
export async function requireStaff() {
  const u = await requireUser();
  if (!u.academyId) redirect("/onboarding");
  return u as CurrentUser & { academyId: string; role: "admin" | "coach" };
}
