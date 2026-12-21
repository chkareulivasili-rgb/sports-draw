import { runReminders } from "@/lib/reminders";

/**
 * Sends due game and practice alarms. Call it every few minutes:
 * Vercel Cron (vercel.json) or any cron service, with "Authorization: Bearer $CRON_SECRET".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  // Without a secret anyone can trigger a run: harmless (each alarm sends once), but set CRON_SECRET in production.
  if (!secret && process.env.NODE_ENV === "production") console.warn("CRON_SECRET is not set: /api/cron/reminders is open");
  return Response.json({ sent: await runReminders() });
}
