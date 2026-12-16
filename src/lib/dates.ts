export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Local YYYY-MM-DD. */
export function ymd(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ym(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function parseYmd(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function mondayOf(d: Date) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (r.getDay() + 6) % 7;
  r.setDate(r.getDate() - day);
  return r;
}

export function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function shiftMonth(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  return ym(new Date(y, m - 1 + n, 1));
}

export function fmtDate(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export function weekdayShort(d: Date | string) {
  return new Date(d).toLocaleDateString("en-GB", { weekday: "short" });
}

/** "Today", "Tomorrow", "Yesterday", else "Wed 16 Dec". */
export function relDay(d: Date | string) {
  const day = new Date(d);
  const today = new Date();
  const diff = Math.round((new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime() -
    new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

/** Minutes between two "HH:MM" strings. */
export function slotMinutes(start: string, end: string) {
  const m = (s: string) => { const [h, mm] = s.split(":").map(Number); return h * 60 + (mm || 0); };
  return Math.max(0, m(end) - m(start));
}
