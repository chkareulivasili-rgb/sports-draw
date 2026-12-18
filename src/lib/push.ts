import "server-only";
import webpush from "web-push";
import { PushSub } from "./models";

type Keys = { publicKey: string; privateKey: string };
const g = globalThis as { __vapid?: Keys };

/** VAPID keys from the environment; in development without them, one pair per server run. */
export function vapidKeys(): Keys | null {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  if (publicKey && privateKey) return { publicKey, privateKey };
  if (process.env.NODE_ENV === "production") return null;
  // shortcut: dev keys change on restart, so devices must allow alarms again; set VAPID_* to keep them.
  return (g.__vapid ??= webpush.generateVAPIDKeys());
}

/** Sends a notification to every device the user allowed. Drops devices the push service no longer knows. */
export async function sendPush(userId: string, msg: { title: string; body: string; url: string }) {
  const keys = vapidKeys();
  if (!keys) return;
  const subs = await PushSub.find({ userId }).lean();
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.keys?.p256dh ?? "", auth: s.keys?.auth ?? "" } },
        JSON.stringify(msg),
        { vapidDetails: { subject: process.env.VAPID_SUBJECT || "mailto:alarms@sportsdraw.app", ...keys }, TTL: 60 * 60 },
      );
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await PushSub.deleteOne({ _id: s._id });
      else console.error("push failed", code ?? e);
    }
  }));
}
