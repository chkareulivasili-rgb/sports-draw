import Link from "next/link";
import { addDays, DAY_NAMES, MONTH_NAMES, mondayOf, parseYmd, ymd } from "@/lib/dates";

type PracticeLite = { _id: unknown; date: Date; startTime: string; endTime: string; location: string; blocks: { title: string }[] };
type Day = { day?: number | null; focus?: string | null; notes?: string | null };

const MONTH_COLORS = ["#4263eb", "#4c6ef5", "#2f9e44", "#37b24d", "#f59f00", "#f76707", "#e8590c", "#d6336c", "#ae3ec9", "#7048e8", "#1098ad", "#1c7ed6"];

export function WeekGrid({
  weekStart, days, practices, teamId, edit, link = true,
}: {
  weekStart: string; days: Day[]; practices: PracticeLite[]; teamId: string; edit: boolean; link?: boolean;
}) {
  const start = parseYmd(weekStart);
  const today = ymd(new Date());
  return (
    <div className="week">
      {DAY_NAMES.map((name, i) => {
        const date = addDays(start, i);
        const d = days.find((x) => x.day === i);
        const dayPractices = practices.filter((p) => ymd(new Date(p.date)) === ymd(date));
        return (
          <div key={i} className={`day ${ymd(date) === today ? "today" : ""}`}>
            <div className="day-head"><b>{name}</b><span>{date.getDate()} {MONTH_NAMES[date.getMonth()].slice(0, 3)}</span></div>
            <div className="day-body">
              {edit ? (
                <>
                  <input name={`focus${i}`} defaultValue={d?.focus ?? ""} placeholder="Focus" aria-label={`${name} focus`} />
                  <textarea name={`notes${i}`} defaultValue={d?.notes ?? ""} placeholder="Notes" aria-label={`${name} notes`} />
                </>
              ) : (
                <>
                  {d?.focus && <div className="s-focus"><b>{d.focus}</b></div>}
                  {d?.notes && <div className="s-loc">{d.notes}</div>}
                </>
              )}
              {dayPractices.map((p) => (
                <Link key={String(p._id)} href={link ? `/teams/${teamId}/practices/${p._id}` : "#"} className="session" style={{ ["--c" as string]: "var(--accent)" }}>
                  <div className="s-type">Practice</div>
                  <div className="s-time">{p.startTime}–{p.endTime}</div>
                  <div className="s-loc">{p.location}</div>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function MonthCalendar({ month, practices, teamId, link = true }: { month: string; practices: PracticeLite[]; teamId: string; link?: boolean }) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const start = mondayOf(first);
  const today = ymd(new Date());
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = cells[35].getMonth() === m - 1 ? 6 : 5;
  return (
    <div className="cal">
      {DAY_NAMES.map((d) => <div key={d} className="cal-h">{d}</div>)}
      {cells.slice(0, weeks * 7).map((date) => {
        const key = ymd(date);
        const dp = practices.filter((p) => ymd(new Date(p.date)) === key);
        return (
          <div key={key} className={`cal-day ${date.getMonth() !== m - 1 ? "other" : ""} ${key === today ? "today" : ""}`}>
            <span className="cal-num">{date.getDate()}</span>
            {dp.map((p) => (
              <Link key={String(p._id)} href={link ? `/teams/${teamId}/practices/${p._id}` : "#"} className="cal-sess" style={{ ["--c" as string]: "var(--accent)" }}>
                {p.startTime} Practice
              </Link>
            ))}
          </div>
        );
      })}
    </div>
  );
}

type Month = { month: number; theme?: string | null; goals: string[]; keySkills: string[] };

export function YearView({ months, edit }: { months: Month[]; edit: boolean }) {
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const current = new Date().getMonth() + 1;
  return (
    <>
      <div className="timeline">
        {MONTH_NAMES.map((name, i) => (
          <div key={name} style={{ ["--c" as string]: MONTH_COLORS[i], outline: i + 1 === current ? "3px solid var(--ink)" : undefined }} title={byMonth.get(i + 1)?.theme ?? ""}>
            {name.slice(0, 3)}
          </div>
        ))}
      </div>
      <div className="months">
        {MONTH_NAMES.map((name, i) => {
          const m = byMonth.get(i + 1);
          return (
            <div key={name} className="month-card" style={{ ["--c" as string]: MONTH_COLORS[i] }}>
              <div className="mc-head"><strong>{name}</strong>{i + 1 === current && <span className="pill">Now</span>}</div>
              {edit ? (
                <>
                  <label className="fld"><span>Theme</span><input name={`theme${i}`} defaultValue={m?.theme ?? ""} /></label>
                  <label className="fld"><span>Goals (one per line)</span><textarea name={`goals${i}`} defaultValue={m?.goals.join("\n")} /></label>
                  <label className="fld"><span>Key skills (one per line)</span><textarea name={`skills${i}`} defaultValue={m?.keySkills.join("\n")} /></label>
                </>
              ) : (
                <>
                  <div className="mc-theme">{m?.theme || <span className="muted">No theme yet</span>}</div>
                  {!!m?.goals.length && <ul className="small">{m.goals.map((g) => <li key={g}>{g}</li>)}</ul>}
                  {!!m?.keySkills.length && (
                    <div className="row">{m.keySkills.map((s) => <span key={s} className="chip">{s}</span>)}</div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
