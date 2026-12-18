"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { PushSub, User } from "@/lib/models";
import { sendEmail, siteUrl } from "@/lib/email";
import { sendPush } from "@/lib/push";
import { alarmEmail, PRACTICE_LEAD_H } from "@/lib/reminders";

type Sub = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

/** Saves this device for push alarms. */
export async function savePushSub(sub: Sub) {
  const user = await requireUser();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys.auth) return { error: "This browser gave no push address" };
  await PushSub.updateOne(
    { endpoint: sub.endpoint },
    { $set: { userId: user.id, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } } },
    { upsert: true },
  );
  await sendPush(user.id, { title: "Alarms are on", body: "You'll get an alarm 4 hours before games and 2 hours before practices.", url: "/account" });
}

export async function removePushSub(endpoint: string) {
  const user = await requireUser();
  await PushSub.deleteOne({ endpoint, userId: user.id });
}

export async function saveEmailAlarms(form: FormData) {
  const user = await requireUser();
  await User.updateOne({ _id: user.id }, { $set: { emailAlarms: form.get("emailAlarms") === "on" } });
  revalidatePath("/account");
}

/** Sends one sample alarm to the current user on every channel they have on. */
export async function sendTestAlarm() {
  const user = await requireUser();
  const u = await User.findById(user.id).lean();
  if (!u) return { error: "No account" };
  const e = { title: "Test alarm · Sports Draw", body: "This is how game and practice alarms look." };
  await sendPush(user.id, { title: `In ${PRACTICE_LEAD_H} hours: ${e.title}`, body: e.body, url: "/account" });
  if (u.emailAlarms !== false) await sendEmail(alarmEmail(u, e, `${siteUrl()}/account`, `In ${PRACTICE_LEAD_H} hours`));
}

/** Makes (or, with renew, replaces) the secret behind the personal calendar link. */
export async function makeCalLink(renew: boolean) {
  const user = await requireUser();
  const u = await User.findById(user.id, { calToken: 1 }).lean();
  if (u?.calToken && !renew) return;
  await User.updateOne({ _id: user.id }, { $set: { calToken: randomBytes(18).toString("base64url") } });
  revalidatePath("/account");
}
