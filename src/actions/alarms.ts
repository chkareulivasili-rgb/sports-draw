"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { PushSub, User } from "@/lib/models";
import { sendPush } from "@/lib/push";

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
