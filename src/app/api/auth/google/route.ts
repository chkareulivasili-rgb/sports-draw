import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { origin } from "@/lib/email";
import { googleOn, STATE_COOKIE } from "@/lib/google";

/** Sends the visitor to Google's account chooser. */
export async function GET() {
  if (!googleOn()) redirect("/sign-in");
  const state = randomBytes(24).toString("base64url");
  // The callback must return the same state, so nobody can sign a visitor into someone else's account.
  (await cookies()).set(STATE_COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${await origin()}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
}
