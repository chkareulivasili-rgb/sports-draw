import "server-only";
import { headers } from "next/headers";
import { emailToken } from "./auth";

/**
 * True when no mail service is set up (no RESEND_API_KEY): emails are only logged, and new
 * accounts count as confirmed at sign-up. shortcut: anyone can then claim an invited email;
 * set RESEND_API_KEY to require real confirmation again.
 */
export const mailOff = () => !process.env.RESEND_API_KEY;

export async function origin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export async function verifyLink(userId: string, email: string) {
  return `${await origin()}/verify?token=${await emailToken(userId, email)}`;
}

/** Site address outside a request (alarm runner): APP_URL, else Vercel's, else local dev. */
export function siteUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}

/** Sends one email through Resend's HTTP API. In dev without a key it only logs. */
export async function sendEmail(m: { to: string; subject: string; text: string; html: string }) {
  if (mailOff()) return console.log(`[email to ${m.to}] ${m.subject}`);
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Email is not set up (RESEND_API_KEY missing)");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "Sports Draw <onboarding@resend.dev>", ...m }),
  });
  if (!res.ok) throw new Error(`Email could not be sent (${res.status})`);
}

/** Sends the confirmation email. */
export async function sendVerifyEmail(user: { id: string; name: string; email: string }) {
  const link = await verifyLink(user.id, user.email);
  if (mailOff()) return; // dev without a key: the banner shows the link instead
  try {
    await sendEmail({
      to: user.email,
      subject: "Confirm your email for Sports Draw",
      text: `Hi ${user.name},\n\nConfirm your email to see your team's schedule in Sports Draw:\n${link}\n\nThe link works for 24 hours. If you didn't sign up, ignore this email.`,
      html: `<p>Hi ${escape(user.name)},</p><p>Confirm your email to see your team's schedule in Sports Draw.</p><p><a href="${link}">Confirm my email</a></p><p style="color:#666">The link works for 24 hours. If you didn't sign up, ignore this email.</p>`,
    });
  } catch {
    throw new Error("The confirmation email could not be sent");
  }
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
