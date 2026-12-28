import "server-only";
import { createRemoteJWKSet, jwtVerify } from "jose";

/** Google sign-in is on when the OAuth client is set (Google Cloud console > Credentials). */
export const googleOn = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const STATE_COOKIE = "sd_g_state";
export const SPORTS_COOKIE = "sd_g_sports";

const jwks = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

/** Trades the one-time code for Google's signed ID token and checks it really comes from Google for this app. */
export async function googleProfile(code: string, redirectUri: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, redirect_uri: redirectUri, grant_type: "authorization_code",
      client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`);
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) throw new Error("Google sent no ID token");
  const { payload } = await jwtVerify(id_token, jwks, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const p = payload as { sub: string; email?: string; email_verified?: boolean; name?: string };
  if (!p.email || !p.email_verified) throw new Error("Google did not confirm this email address");
  return { googleId: p.sub, email: p.email.toLowerCase(), name: p.name || p.email.split("@")[0] };
}
