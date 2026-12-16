import Link from "next/link";
import { addDays, DAY_NAMES, MONTH_NAMES, mondayOf, parseYmd, relDay, ymd } from "@/lib/dates";
import Icon from "./Icon";

type PracticeLite = { _id: unknown; date: Date; startTime: string; endTime: string; location: string; blocks: { title: string }[] };
type Day = { day?: number | null; focus?: string | null; notes?: string | null };

/** A practice chip: links to the practice for signed-in views, plain text on public share pages. */
function PracticeChip({ p, teamId, link, className, children }: {
  p: PracticeLite; teamId: string; link: boolean; className: string; children: React.ReactNode;
}) {
  return link
    ? <Link href={`/teams/${teamId}/practices/${p._id}`} className={className}>{children}</Link>
    : <div className={className}>{children}</div>;
}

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
        const empty = !edit && !d?.focus && !d?.notes && dayPractices.length === 0;
        return (
          <div key={i} className={`day ${ymd(date) === today ? "today" : ""} ${empty ? "rest" : ""}`}>
            <div className="day-head">
              <b>{name}</b><span className="num">{date.getDate()} {MONTH_NAMES[date.getMonth()].slice(0, 3)}</span>
              {ymd(date) === today && <span className="today-tag">Today</span>}
            </div>
            <div className="day-body">
              {edit ? (
                <>
                  <label className="sr-only" htmlFor={`focus${i}`}>{name} focus</label>
                  <input id={`focus${i}`} name={`focus${i}`} defaultValue={d?.focus ?? ""} placeholder="Focus of the day" />
                  <label className="sr-only" htmlFor={`notes${i}`}>{name} notes</label>
                  <textarea id={`notes${i}`} name={`notes${i}`} defaultValue={d?.notes ?? ""} placeholder="Notes for players and parents" />
                </>
              ) : (
                <>
                  {d?.focus && <div className="s-focus">{d.focus}</div>}
                  {d?.notes && <div className="s-note">{d.notes}</div>}
                  {empty && <div className="s-note">Rest day</div>}
                </>
              )}
              {dayPractices.map((p) => (
                <PracticeChip key={String(p._id)} p={p} teamId={teamId} link={link} className="session">
                  <span className="s-type"><Icon name="whistle" size={14} /> Practice</span>
                  <span className="s-time num">{p.startTime}–{p.endTime}</span>
                  {p.location && <span className="s-note">{p.location}</span>}
                  {link && <span className="s-open">Open plan <Icon name="right" size={12} /></span>}
                </PracticeChip>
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
  const start = mondayOf(new Date(y, m - 1, 1));
  const today = ymd(new Date());
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = cells[35].getMonth() === m - 1 ? 6 : 5;
  const sorted = [...practices].sort((a, b) => +new Date(a.date) - +new Date(b.date));
  return (
    <>
      <div className="cal" aria-label="Month calendar">
        {DAY_NAMES.map((d) => <div key={d} className="cal-h">{d}</div>)}
        {cells.slice(0, weeks * 7).map((date) => {
          const key = ymd(date);
          const dp = practices.filter((p) => ymd(new Date(p.date)) === key);
          return (
            <div key={key} className={`cal-day ${date.getMonth() !== m - 1 ? "other" : ""} ${key === today ? "today" : ""}`}>
              <span className="cal-num num">{date.getDate()}</span>
              {dp.map((p) => (
                <PracticeChip key={String(p._id)} p={p} teamId={teamId} link={link} className="cal-sess">
                  <span className="num">{p.startTime}</span> Practice
                </PracticeChip>
              ))}
            </div>
          );
        })}
      </div>
      {/* Phones get a list instead of a 7-column grid. */}
      <ul className="cal-agenda">
        {sorted.length === 0 && <li className="muted">No practices this month.</li>}
        {sorted.map((p) => (
          <li key={String(p._id)}>
            <PracticeChip p={p} teamId={teamId} link={link} className="agenda-row">
              <b>{relDay(p.date)}</b>
              <span className="num">{p.startTime}–{p.endTime}</span>
              <span className="muted">{p.location}</span>
            </PracticeChip>
          </li>
        ))}
      </ul>
    </>
  );
}

type Month = { month: number; theme?: string | null; goals: string[]; keySkills: string[] };

export function YearView({ months, edit }: { months: Month[]; edit: boolean }) {
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const current = new Date().getMonth() + 1;
  return (
    <>
      <nav className="timeline" aria-label="Jump to month">
        {MONTH_NAMES.map((name, i) => (
          <a key={name} href={`#month-${i + 1}`} className={i + 1 === current ? "now" : ""} title={byMonth.get(i + 1)?.theme ?? ""}>
            {name.slice(0, 3)}
          </a>
        ))}
      </nav>
      <div className="months">
        {MONTH_NAMES.map((name, i) => {
          const m = byMonth.get(i + 1);
          const now = i + 1 === current;
          return (
            <div key={name} id={`month-${i + 1}`} className={`month-card ${now ? "now" : ""}`}>
              <div className="mc-head"><strong>{name}</strong>{now && <span className="pill">This month</span>}</div>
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
