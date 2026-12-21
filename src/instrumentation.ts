/**
 * Practice dates are stored as local midnight and "today" is computed on the server,
 * so every server (local dev, Vercel's UTC machines) must share one academy time zone.
 * Set APP_TIMEZONE to change it.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  process.env.TZ = process.env.APP_TIMEZONE || "Asia/Tbilisi";
  // A long-running server (local dev, `next start`) checks alarms itself every minute.
  // On Vercel nothing stays running, so an outside scheduler calls the same route (see README).
  if (!process.env.VERCEL) {
    const url = `http://localhost:${process.env.PORT || 3000}/api/cron/reminders`;
    const auth = process.env.CRON_SECRET ? { authorization: `Bearer ${process.env.CRON_SECRET}` } : undefined;
    setInterval(() => fetch(url, { headers: auth }).catch(() => {}), 60_000).unref();
  }
}
