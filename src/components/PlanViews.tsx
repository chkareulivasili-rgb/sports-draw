import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { addDays, DAY_NAMES, MONTH_NAMES, mondayOf, parseYmd, relDay, ymd } from "@/lib/dates";
import { gameTags, isGame, kindLabel, phaseOf, suggestedLoad, type SportProfile } from "@/lib/sports";
import { Field } from "./Diagram";
import { H, W } from "./diagram-types";
import Icon from "./Icon";

type PracticeLite = { _id: unknown; date: Date; startTime: string; endTime: string; location: string; blocks: { title: string }[] };
type Day = { day?: number | null; focus?: string | null; notes?: string | null; kind?: string | null; opponent?: string | null; time?: string | null; place?: string | null; load?: number | null };
export type GameEvent = { date: string; kind: string; opponent?: string | null };

const LOAD = ["Off", "Low", "Medium", "High"];
/** A tournament is a place you go to, a game is someone you play. */
const vsWord = (kind?: string | null) => (kind === "tournament" ? "at" : "vs");

/** CSS variables that colour a schedule in its sport's palette. */
export const sportVars = (sp: SportProfile) => ({ "--sp": sp.accent, "--sp-ink": sp.ink, "--sp-soft": sp.soft }) as CSSProperties;

/** Game and tournament days from weekly plans, as dated events for the month view. */
export function gameEvents(plans: { weekStart: string; days: Day[] }[]): GameEvent[] {
  return plans.flatMap((pl) => pl.days.filter((d) => isGame(d.kind)).map((d) => ({
    date: ymd(addDays(parseYmd(pl.weekStart), d.day ?? 0)), kind: d.kind!, opponent: d.opponent,
  })));
}

/** A practice chip: links to the practice for signed-in views, plain text on public share pages. */
function PracticeChip({ p, teamId, link, className, children }: {
  p: PracticeLite; teamId: string; link: boolean; className: string; children: ReactNode;
}) {
  return link
    ? <Link href={`/teams/${teamId}/practices/${p._id}`} className={className}>{children}</Link>
    : <div className={className}>{children}</div>;
}

function LoadBars({ value, suggested }: { value: number; suggested: boolean }) {
  return (
    <span className={`load ${suggested ? "suggested" : ""}`} title={`${suggested ? "Suggested load" : "Load"}: ${LOAD[value]}`}>
      {[1, 2, 3].map((n) => <i key={n} className={n <= value ? "on" : ""} />)}
      <span className="sr-only">{suggested ? "Suggested load" : "Load"}: {LOAD[value]}</span>
    </span>
  );
}

/** The week's load wave: one point per day (0–3), game days marked, today ringed. */
function LoadCurve({ loads, games, today }: { loads: number[]; games: number[]; today: number }) {
  const x = (i: number) => 12 + i * 36, y = (v: number) => 52 - v * 14;
  const pts = loads.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return (
    <figure className="sb-curve" aria-label={`Load by day: ${loads.map((v, i) => `${DAY_NAMES[i]} ${LOAD[v]}`).join(", ")}`}>
      <svg viewBox="0 0 240 76" aria-hidden="true">
        {[1, 2, 3].map((v) => <line key={v} x1="4" x2="236" y1={y(v)} y2={y(v)} className="grid" />)}
        <polygon points={`${x(0)},${y(0)} ${pts} ${x(6)},${y(0)}`} className="area" />
        <polyline points={pts} className="line" />
        {loads.map((v, i) => (
          <g key={i}>
            {i === today && <circle cx={x(i)} cy={y(v)} r="7" className="ring" />}
            <circle cx={x(i)} cy={y(v)} r={games.includes(i) ? 4.5 : 3} className={games.includes(i) ? "dot game" : "dot"} />
            <text x={x(i)} y="72" className={i === today ? "now" : ""}>{DAY_NAMES[i][0]}</text>
          </g>
        ))}
      </svg>
      <figcaption>Load by day</figcaption>
    </figure>
  );
}

/** Week header: the sport's own court behind a summary of the week (sessions, game days, load, next game). */
function SportBanner({ sp, days, tags, practices, start }: { sp: SportProfile; days: (Day | undefined)[]; tags: string[]; practices: number; start: Date }) {
  const games = days.map((d, i) => ({ d, i })).filter(({ d }) => isGame(d?.kind));
  const loads = days.map((d, i) => d?.load ?? suggestedLoad(d?.kind, tags[i]));
  const sum = loads.reduce((a, b) => a + b, 0);
  const weekLoad = sum >= 13 ? 3 : sum >= 7 ? 2 : sum >= 3 ? 1 : 0; // shortcut: fixed thresholds on summed 0–3 day loads
  const todayI = DAY_NAMES.findIndex((_, i) => ymd(addDays(start, i)) === ymd(new Date()));
  const next = games.find((g) => todayI < 0 || g.i >= todayI) ?? games[0];
  const until = next && todayI >= 0 ? next.i - todayI : null;
  const countdown = until == null ? null : until === 0 ? "Today" : until === 1 ? "Tomorrow" : until > 1 ? `In ${until} days` : "Played";
  return (
    <div className="sched-banner">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="sb-field"><Field bg={sp.field} /></svg>
      <div className="sb-body">
        <div className="sb-sport">{sp.name} week</div>
        {next ? (
          <div className="sb-next">
            <span className="sb-label">{kindLabel(sp, next.d?.kind)}{countdown && <> · {countdown}</>}</span>
            <b>{DAY_NAMES[next.i]} {addDays(start, next.i).getDate()} {MONTH_NAMES[addDays(start, next.i).getMonth()].slice(0, 3)}</b>
            {next.d?.opponent && <span>{vsWord(next.d.kind)} {next.d.opponent}</span>}
          </div>
        ) : <div className="sb-next"><span className="sb-label">No game this week</span><b>Development week</b></div>}
        <LoadCurve loads={loads} games={games.map((g) => g.i)} today={todayI} />
        <dl className="sb-stats">
          <div><dt>Sessions</dt><dd className="num">{practices}</dd></div>
          <div><dt>Game days</dt><dd className="num">{games.length}</dd></div>
          <div><dt>Days off</dt><dd className="num">{days.filter((d) => d?.kind === "off").length}</dd></div>
          <div><dt>Week load</dt><dd>{LOAD[weekLoad]}</dd></div>
        </dl>
        <p className="sb-tip"><Icon name="alert" size={14} /> {sp.tip}</p>
      </div>
    </div>
  );
}

export function WeekGrid({
  weekStart, days, practices, teamId, edit, sport, link = true, coach = false,
}: {
  weekStart: string; days: Day[]; practices: PracticeLite[]; teamId: string; edit: boolean; sport: SportProfile; link?: boolean; coach?: boolean;
}) {
  const start = parseYmd(weekStart);
  const today = ymd(new Date());
  const byDay = DAY_NAMES.map((_, i) => days.find((x) => x.day === i));
  const tags = gameTags(byDay.map((d) => d?.kind));
  return (
    <div className={`sched style-${sport.style}`} style={sportVars(sport)}>
      <SportBanner sp={sport} days={byDay} tags={tags} practices={practices.length} start={start} />
      <div className="week">
        {DAY_NAMES.map((name, i) => {
          const date = addDays(start, i);
          const d = byDay[i];
          const dayPractices = practices.filter((p) => ymd(new Date(p.date)) === ymd(date));
          const kind = d?.kind ?? (!edit && !d?.focus && !d?.notes && dayPractices.length === 0 ? "off" : dayPractices.length ? "training" : "");
          const game = isGame(kind);
          const load = d?.load ?? suggestedLoad(kind, tags[i]);
          return (
            <div key={i} className={`day kind-${kind || "none"} ${game ? "is-game" : ""} ${ymd(date) === today ? "today" : ""} ${kind === "off" && !edit ? "rest" : ""}`}>
              <div className="day-head">
                <span className="dh-date"><b>{name}</b><span className="num">{date.getDate()}</span></span>
                {tags[i] && <span className={`gd-tag ${game ? "game" : ""}`}>{tags[i]}</span>}
                {ymd(date) === today && <span className="today-tag">Today</span>}
              </div>
              <div className="day-body">
                {edit ? (
                  <>
                    <div className="day-row">
                      <label className="sr-only" htmlFor={`kind${i}`}>{name} day type</label>
                      <select id={`kind${i}`} name={`kind${i}`} defaultValue={d?.kind ?? ""} className="kind-select">
                        <option value="">Day type…</option>
                        {sport.kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                      </select>
                      <label className="sr-only" htmlFor={`load${i}`}>{name} load</label>
                      <select id={`load${i}`} name={`load${i}`} defaultValue={d?.load ?? ""} className="load-select" title="Load">
                        <option value="">Auto load</option>
                        {LOAD.map((l, n) => <option key={l} value={n}>{l}</option>)}
                      </select>
                    </div>
                    <label className="sr-only" htmlFor={`opp${i}`}>{name} opponent or venue</label>
                    <input id={`opp${i}`} name={`opp${i}`} defaultValue={d?.opponent ?? ""} placeholder="Opponent (game days)" />
                    <label className="sr-only" htmlFor={`place${i}`}>{name} venue</label>
                    <input id={`place${i}`} name={`place${i}`} defaultValue={d?.place ?? ""} placeholder="Venue address (game days)" />
                    <label className="day-time"><span>Start time (game days, alarm 4 h before)</span><input type="time" name={`time${i}`} defaultValue={d?.time ?? ""} /></label>
                    <label className="sr-only" htmlFor={`focus${i}`}>{name} focus</label>
                    <input id={`focus${i}`} name={`focus${i}`} defaultValue={d?.focus ?? ""} placeholder="Focus of the day" />
                    <label className="sr-only" htmlFor={`notes${i}`}>{name} notes</label>
                    <textarea id={`notes${i}`} name={`notes${i}`} defaultValue={d?.notes ?? ""} placeholder="Notes for players and parents" />
                  </>
                ) : (
                  <>
                    {kind && (
                      <div className="day-row">
                        <span className={`kind-pill k-${kind}`}>{kindLabel(sport, kind)}</span>
                        {kind !== "off" && <LoadBars value={load} suggested={d?.load == null} />}
                      </div>
                    )}
                    {game && d?.opponent && <div className="vs">{vsWord(kind)} <b>{d.opponent}</b></div>}
                    {game && d?.time && <div className="s-time num">Starts {d.time}</div>}
                    {game && d?.place && <div className="s-note">{d.place}</div>}
                    {game && link && <Link className="game-open" href={`/teams/${teamId}/games/${ymd(date)}`}>Who&apos;s coming · carpool <Icon name="right" size={12} /></Link>}
                    {game && !d?.time && coach && <span className="no-time" title="Add a start time in Edit week so players and parents get the 4-hour alarm">No start time · no alarm</span>}
                    {d?.focus && <div className="s-focus">{d.focus}</div>}
                    {d?.notes && <div className="s-note">{d.notes}</div>}
                  </>
                )}
                {dayPractices.map((p) => (
                  <PracticeChip key={String(p._id)} p={p} teamId={teamId} link={link} className="session">
                    <span className="s-type"><Icon name="whistle" size={14} /> {kindLabel(sport, "training")}</span>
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
    </div>
  );
}

export function MonthCalendar({ month, practices, teamId, sport, events = [], link = true }: {
  month: string; practices: PracticeLite[]; teamId: string; sport: SportProfile; events?: GameEvent[]; link?: boolean;
}) {
  const [y, m] = month.split("-").map(Number);
  const start = mondayOf(new Date(y, m - 1, 1));
  const today = ymd(new Date());
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = cells[35].getMonth() === m - 1 ? 6 : 5;
  const inMonth = (key: string) => key.startsWith(month);
  const agenda = [
    ...practices.map((p) => ({ key: ymd(new Date(p.date)), sort: `${ymd(new Date(p.date))} ${p.startTime}`, p })),
    ...events.filter((e) => inMonth(e.date)).map((e) => ({ key: e.date, sort: `${e.date} 99`, e })),
  ].sort((a, b) => a.sort.localeCompare(b.sort));
  const phase = phaseOf(sport, m);
  return (
    <div className={`sched style-${sport.style}`} style={sportVars(sport)}>
      {phase && <p className={`phase-note tone-${phase.tone}`}><b>{phase.label}</b> · {sport.name}</p>}
      <div className="cal" aria-label="Month calendar">
        {DAY_NAMES.map((d) => <div key={d} className="cal-h">{d}</div>)}
        {cells.slice(0, weeks * 7).map((date) => {
          const key = ymd(date);
          const dp = practices.filter((p) => ymd(new Date(p.date)) === key);
          const ev = events.filter((e) => e.date === key);
          return (
            <div key={key} className={`cal-day ${date.getMonth() !== m - 1 ? "other" : ""} ${key === today ? "today" : ""} ${ev.length ? "has-game" : ""}`}>
              <span className="cal-num num">{date.getDate()}</span>
              {ev.map((e, k) => <span key={k} className="cal-game">{kindLabel(sport, e.kind)}{e.opponent && ` · ${e.opponent}`}</span>)}
              {dp.map((p) => (
                <PracticeChip key={String(p._id)} p={p} teamId={teamId} link={link} className="cal-sess">
                  <span className="num">{p.startTime}</span> {kindLabel(sport, "training")}
                </PracticeChip>
              ))}
            </div>
          );
        })}
      </div>
      {/* Phones get a list instead of a 7-column grid. */}
      <ul className="cal-agenda">
        {agenda.length === 0 && <li className="muted">Nothing scheduled this month.</li>}
        {agenda.map((a, k) => (
          <li key={k}>
            {"p" in a && a.p ? (
              <PracticeChip p={a.p} teamId={teamId} link={link} className="agenda-row">
                <b>{relDay(a.p.date)}</b>
                <span className="num">{a.p.startTime}–{a.p.endTime}</span>
                <span className="muted">{kindLabel(sport, "training")} · {a.p.location}</span>
              </PracticeChip>
            ) : "e" in a && a.e ? (
              <div className="agenda-row agenda-game">
                <b>{relDay(parseYmd(a.e.date))}</b>
                <span>{kindLabel(sport, a.e.kind)}</span>
                <span className="muted">{a.e.opponent ? `${vsWord(a.e.kind)} ${a.e.opponent}` : ""}</span>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

type Month = { month: number; theme?: string | null; goals: string[]; keySkills: string[] };

export function YearView({ months, edit, sport }: { months: Month[]; edit: boolean; sport: SportProfile }) {
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const current = new Date().getMonth() + 1;
  const phases = MONTH_NAMES.map((_, i) => phaseOf(sport, i + 1));
  return (
    <div className={`sched style-${sport.style}`} style={sportVars(sport)}>
      <div className="season-band" aria-label={`${sport.name} season`}>
        {phases.map((ph, i) => (
          <div key={i} className={`sb-month tone-${ph?.tone ?? "off"} ${i + 1 === current ? "now" : ""}`} title={ph?.label}>
            {(i === 0 || phases[i - 1]?.label !== ph?.label) && <span>{ph?.label}</span>}
          </div>
        ))}
      </div>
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
              <div className="mc-head">
                <strong>{name}</strong>
                {phases[i] && <span className={`phase-pill tone-${phases[i]!.tone}`}>{phases[i]!.label}</span>}
                {now && <span className="pill">This month</span>}
              </div>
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
    </div>
  );
}
