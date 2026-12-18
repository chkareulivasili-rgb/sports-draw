import { runReminders } from "@/lib/reminders";

/**
 * Sends due game and practice alarms. Call it every few minutes:
 * Vercel Cron (vercel.json) or any cron service, with "Authorization: Bearer $CRON_SECRET".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret ? req.headers.get("authorization") !== `Bearer ${secret}` : process.env.NODE_ENV === "production") {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json({ sent: await runReminders() });
}
