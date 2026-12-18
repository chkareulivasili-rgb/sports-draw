/**
 * Practice dates are stored as local midnight and "today" is computed on the server,
 * so every server (local dev, Vercel's UTC machines) must share one academy time zone.
 * Set APP_TIMEZONE to change it.
 */
export function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") process.env.TZ = process.env.APP_TIMEZONE || "Asia/Tbilisi";
}
