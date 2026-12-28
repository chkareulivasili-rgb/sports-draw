import Link from "next/link";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import {
  addPlayer, createPractice, renameTeam, removePlayer, saveMonthlyPlan, saveWeeklyPlan, saveYearlyProgram, setShareLink,
} from "@/actions/team";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import Icon, { type IconName } from "@/components/Icon";
import Avatar from "@/components/Avatar";
import PhotoPicker from "@/components/PhotoPicker";
import { photosOn } from "@/lib/cloudinary";
import { gameEvents, MonthCalendar, WeekGrid, YearView } from "@/components/PlanViews";
import { sportProfile, type SportProfile } from "@/lib/sports";
import { getTeamAccess } from "@/lib/access";
import { ageOn, ageWarning, sideFor, teamTheme } from "@/lib/age";
import {
  addDays, fmtDate, mondayOf, monthLabel, parseYmd, relDay, shiftMonth, slotMinutes, weekdayShort, ym, ymd,
} from "@/lib/dates";
import { MonthlyPlan, Player, Practice, WeeklyPlan, YearlyProgram } from "@/lib/models";

const TABS: [string, string, IconName][] = [
  ["weekly", "Weekly plan", "calendar"],
  ["practices", "Practices", "whistle"],
  ["monthly", "Monthly plan", "month"],
  ["yearly", "Yearly program", "compass"],
  ["players", "Players", "users"],
  ["share", "Share", "link"],
];
// Player details (birth dates, emails) are personal data: only the team's editors see them.
const EDITOR_ONLY = new Set(["players", "share"]);

const getPlayers = (teamId: string) => Player.find({ teamIds: teamId }).sort({ lastName: 1 }).lean();
type PlayerDoc = Awaited<ReturnType<typeof getPlayers>>[number];

export default async function TeamPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; edit?: string; week?: string; month?: string; year?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { team, canEdit } = await getTeamAccess(id);
  const tabs = TABS.filter(([t]) => canEdit || !EDITOR_ONLY.has(t));
  const tab = tabs.some(([t]) => t === sp.tab) ? sp.tab! : "weekly";
  const players = await getPlayers(String(team._id));
  const theme = teamTheme(players.map((p) => p.birthDate));
  const base = `/teams/${id}`;
  const linked = new Set(players.flatMap((p) => [...(p.userId ? [String(p.userId)] : []), ...p.parentUserIds.map(String)]));
  const audience = `Visible to ${linked.size} linked ${linked.size === 1 ? "account" : "accounts"}${team.shareToken ? " and the share link" : ""}.`;

  return (
    <div className={`theme-${theme}`}>
      <div className="page-head">
        <div>
          <div className="crumbs"><Link href="/dashboard">Teams</Link> / {team.name}</div>
          <h1>
            <span className="team-dot" style={{ background: team.color }} /> {team.name}{" "}
            <span className={`tag ${theme}`}>{theme === "kids" ? "Kids 6–16" : theme === "adults" ? "Adults 17–45" : "Mixed ages"}</span>
          </h1>
          <div className="muted">{team.sport}{team.season ? ` · Season ${team.season}` : ""} · {players.length} players{!canEdit && " · view only"}</div>
        </div>
        {canEdit && (
          // Keyed on the name so it closes again once the new name is saved.
          <details key={team.name} className="rename">
            <summary className="btn secondary sm"><Icon name="pencil" size={14} /> Rename team</summary>
            <ActionForm action={renameTeam.bind(null, id)} success="Team renamed" className="rename-form">
              <label className="sr-only" htmlFor="team-name">Team name</label>
              <input id="team-name" name="name" defaultValue={team.name} required maxLength={60} />
              <SubmitButton pending="Saving…">Save</SubmitButton>
            </ActionForm>
          </details>
        )}
      </div>
      <nav className="tabs" aria-label="Team sections">
        {tabs.map(([t, label, icon]) => (
          <Link key={t} href={`${base}?tab=${t}`} className={tab === t ? "active" : ""} aria-current={tab === t ? "page" : undefined}>
            <Icon name={icon} size={16} /> {label}
          </Link>
        ))}
      </nav>

      {tab === "players" && canEdit && <PlayersTab teamId={id} players={players} />}
      {tab === "practices" && <PracticesTab teamId={id} canEdit={canEdit} />}
      {tab === "weekly" && <WeeklyTab teamId={id} canEdit={canEdit} editing={canEdit && sp.edit === "1"} week={sp.week} audience={audience} sport={sportProfile(team.sport)} />}
      {tab === "monthly" && <MonthlyTab teamId={id} canEdit={canEdit} month={sp.month} audience={audience} sport={sportProfile(team.sport)} />}
      {tab === "yearly" && <YearlyTab teamId={id} canEdit={canEdit} editing={canEdit && sp.edit === "1"} year={sp.year} season={team.season} sport={sportProfile(team.sport)} />}
      {tab === "share" && canEdit && <ShareTab teamId={id} token={team.shareToken} />}
    </div>
  );
}

function PlayersTab({ teamId, players }: { teamId: string; players: PlayerDoc[] }) {
  return (
    <>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Born</th><th>Age</th><th>Group</th><th>Player email</th><th>Parent emails</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {players.map((p) => {
              const side = sideFor(p.birthDate);
              const warn = ageWarning(p.birthDate);
              const name = `${p.firstName} ${p.lastName}`;
              return (
                <tr key={String(p._id)}>
                  <td>
                    <div className="row nowrap">
                      <Avatar photo={p.photo} name={name} sm />
                      <div><b>{name}</b>{photosOn() && <PhotoPicker kind="player" playerId={String(p._id)} has={!!p.photo} of={name} />}</div>
                    </div>
                  </td>
                  <td className="num">{ymd(new Date(p.birthDate))}</td>
                  <td className="num">{ageOn(p.birthDate)} {warn && <span className="warn"><Icon name="alert" size={14} /> {warn}</span>}</td>
                  <td><span className={`tag ${side}`}>{side === "kids" ? "Kids" : "Adults"}</span></td>
                  <td className="small">{p.email ?? "—"} {p.userId && <span className="linked">linked</span>}</td>
                  <td className="small">
                    {p.parentEmails.join(", ") || "—"} {p.parentUserIds.length > 0 && <span className="linked">linked</span>}
                  </td>
                  <td className="end">
                    <form action={removePlayer.bind(null, teamId, String(p._id))}>
                      <ConfirmButton className="link-danger sm" message={`Remove ${name} from this team? Their attendance history stays, and you can add them again later.`}>
                        Remove
                      </ConfirmButton>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {players.length === 0 && <p className="muted">No players yet. Add the first one below.</p>}
      </div>
      <ActionForm action={addPlayer.bind(null, teamId)} success="Player added" resetOnSuccess className="card grid4 section">
        <h2 className="span-all">Add player</h2>
        <label className="fld"><span>First name</span><input name="firstName" required /></label>
        <label className="fld"><span>Last name</span><input name="lastName" required /></label>
        <label className="fld"><span>Birth date</span><input name="birthDate" type="date" required /></label>
        <label className="fld"><span>Player email (optional)</span><input name="email" type="email" /></label>
        <label className="fld span2"><span>Parent emails (comma separated, for kids)</span><input name="parentEmails" /></label>
        <div className="span2 end"><SubmitButton pending="Adding…">Add player</SubmitButton></div>
        <p className="muted small span-all">
          When someone signs up with one of these emails, they're linked automatically and see this team's schedule.
        </p>
      </ActionForm>
    </>
  );
}

async function PracticesTab({ teamId, canEdit }: { teamId: string; canEdit: boolean }) {
  const practices = await Practice.find({ teamId }).sort({ date: 1 }).lean();
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const upcoming = practices.filter((p) => p.date >= today);
  const past = practices.filter((p) => p.date < today).reverse();
  const last = practices.at(-1);

  const row = (p: (typeof practices)[number], isPast: boolean) => {
    const mins = p.blocks.reduce((s, b) => s + (b.durationMin ?? 0), 0);
    const present = p.attendance.filter((a) => a.status === "present" || a.status === "late").length;
    const noAttendance = isPast && p.attendance.length === 0;
    const isToday = ymd(new Date(p.date)) === ymd(today);
    return (
      <Link key={String(p._id)} href={`/teams/${teamId}/practices/${p._id}`} className={`practice-row ${isToday ? "is-today" : ""}`}>
        <div className="date-box"><b>{new Date(p.date).getDate()}</b><span>{weekdayShort(p.date)}</span></div>
        <div className="grow">
          <b>{relDay(p.date)} · {p.startTime}–{p.endTime}</b>
          <div className="muted small">{p.location || "No location"} · {p.blocks.length} drills · {mins} of {slotMinutes(p.startTime, p.endTime)} min planned</div>
          {p.goals.length > 0 && <div className="small">{p.goals.join(" · ")}</div>}
        </div>
        {p.attendance.length > 0 && <span className="pill"><Icon name="check" size={14} /> {present}/{p.attendance.length}</span>}
        {noAttendance && <span className="pill warn-pill">No attendance</span>}
      </Link>
    );
  };

  // Group upcoming practices by week (Monday).
  const weeks = new Map<string, typeof practices>();
  for (const p of upcoming) {
    const k = ymd(mondayOf(new Date(p.date)));
    weeks.set(k, [...(weeks.get(k) ?? []), p]);
  }
  const missing = past.filter((p) => p.attendance.length === 0).length;

  return (
    <>
      {canEdit && (
        <form action={createPractice.bind(null, teamId)} className="card grid4 section-gap">
          <h2 className="span-all">New practice</h2>
          <label className="fld"><span>Date</span><input type="date" name="date" defaultValue={ymd(new Date())} required /></label>
          <label className="fld"><span>Start</span><input type="time" name="startTime" defaultValue={last?.startTime ?? "17:00"} /></label>
          <label className="fld"><span>End</span><input type="time" name="endTime" defaultValue={last?.endTime ?? "18:30"} /></label>
          <label className="fld"><span>Location</span><input name="location" defaultValue={last?.location ?? ""} /></label>
          <label className="fld"><span>Repeat weekly</span>
            <select name="repeat" defaultValue="1">
              <option value="1">Just once</option>
              <option value="4">For 4 weeks</option>
              <option value="8">For 8 weeks</option>
              <option value="12">For 12 weeks</option>
            </select>
          </label>
          <div className="end span-all"><SubmitButton pending="Creating…"><Icon name="plus" size={16} /> Create practice</SubmitButton></div>
        </form>
      )}
      {upcoming.length === 0 && <div className="card empty">No upcoming practices.{canEdit && " Create one above, or repeat it for the next weeks."}</div>}
      {[...weeks].map(([wk, list]) => (
        <section key={wk} className="week-group">
          <h2 className="group-title">Week of {fmtDate(parseYmd(wk)).replace(/^\w+, /, "")}</h2>
          <div className="practice-list">{list.map((p) => row(p, false))}</div>
        </section>
      ))}
      {past.length > 0 && (
        <details className="past">
          <summary>
            Past practices ({past.length}){missing > 0 && <span className="pill warn-pill">{missing} without attendance</span>}
          </summary>
          <div className="practice-list">{past.map((p) => row(p, true))}</div>
        </details>
      )}
    </>
  );
}

function Pager({ prev, next, today, label, action }: { prev: string; next: string; today?: string; label: string; action?: ReactNode }) {
  return (
    <div className="toolbar">
      <Link className="btn secondary sm icon-btn" href={prev} aria-label="Previous"><Icon name="left" size={16} /></Link>
      <strong>{label}</strong>
      <Link className="btn secondary sm icon-btn" href={next} aria-label="Next"><Icon name="right" size={16} /></Link>
      {today && <Link className="btn ghost sm" href={today}>Today</Link>}
      {action && <span className="push">{action}</span>}
    </div>
  );
}

async function WeeklyTab({ teamId, canEdit, editing, week, audience, sport }: { teamId: string; canEdit: boolean; editing: boolean; week?: string; audience: string; sport: SportProfile }) {
  const start = mondayOf(week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? parseYmd(week) : new Date());
  const weekStart = ymd(start);
  const [plan, practices] = await Promise.all([
    WeeklyPlan.findOne({ teamId, weekStart }).lean(),
    Practice.find({ teamId, date: { $gte: start, $lt: addDays(start, 7) } }).lean(),
  ]);
  const nav = (n: number) => `/teams/${teamId}?tab=weekly&week=${ymd(addDays(start, 7 * n))}`;
  const grid = <WeekGrid weekStart={weekStart} days={plan?.days ?? []} practices={practices} teamId={teamId} edit={editing} sport={sport} coach={canEdit} />;
  const here = `/teams/${teamId}?tab=weekly&week=${weekStart}`;
  return (
    <>
      <Pager prev={nav(-1)} next={nav(1)} today={`/teams/${teamId}?tab=weekly`} label={`Week of ${fmtDate(start)}`}
        action={canEdit && (editing
          ? <Link className="btn secondary sm" href={here}>Done editing</Link>
          : <Link className="btn sm" href={`${here}&edit=1`}><Icon name="pencil" size={16} /> Edit week</Link>)} />
      {editing ? (
        <ActionForm key={weekStart} action={saveWeeklyPlan.bind(null, teamId, weekStart)} success="Weekly plan published" guard>
          {grid}
          <div className="savebar">
            <SubmitButton pending="Publishing…">Save &amp; publish weekly plan</SubmitButton>
            <span className="muted small">{audience}{plan?.publishedAt && ` Last published ${fmtDate(plan.publishedAt)}.`}</span>
          </div>
        </ActionForm>
      ) : (
        plan || canEdit ? grid : <div className="card empty">No weekly plan published for this week yet.</div>
      )}
    </>
  );
}

async function MonthlyTab({ teamId, canEdit, month, audience, sport }: { teamId: string; canEdit: boolean; month?: string; audience: string; sport: SportProfile }) {
  const m = month && /^\d{4}-\d{2}$/.test(month) ? month : ym(new Date());
  const [y, mm] = m.split("-").map(Number);
  const [plan, practices, weeks] = await Promise.all([
    MonthlyPlan.findOne({ teamId, month: m }).lean(),
    Practice.find({ teamId, date: { $gte: new Date(y, mm - 1, 1), $lt: new Date(y, mm, 1) } }).lean(),
    WeeklyPlan.find({ teamId, weekStart: { $gte: ymd(addDays(new Date(y, mm - 1, 1), -6)), $lt: ymd(new Date(y, mm, 1)) } }).lean(),
  ]);
  const events = gameEvents(weeks.map((w) => ({ weekStart: w.weekStart, days: w.days })));
  const nav = (n: number) => `/teams/${teamId}?tab=monthly&month=${shiftMonth(m, n)}`;
  return (
    <>
      <Pager prev={nav(-1)} next={nav(1)} today={`/teams/${teamId}?tab=monthly`} label={`${monthLabel(m)} · ${practices.length} sessions · ${events.filter((e) => e.date.startsWith(m)).length} game days`} />
      <div className="month-layout">
        <MonthCalendar month={m} practices={practices} teamId={teamId} sport={sport} events={events} />
        <div className="side">
          {canEdit ? (
            <ActionForm key={m} action={saveMonthlyPlan.bind(null, teamId, m)} success="Monthly plan published" guard className="card stack">
              <h2>Monthly plan</h2>
              <label className="fld"><span>Focus</span><input name="focus" defaultValue={plan?.focus ?? ""} /></label>
              <label className="fld"><span>Goals (one per line)</span><textarea name="goals" rows={4} defaultValue={plan?.goals.join("\n")} /></label>
              <label className="fld"><span>Notes</span><textarea name="notes" rows={4} defaultValue={plan?.notes ?? ""} /></label>
              <SubmitButton pending="Publishing…">Save &amp; publish</SubmitButton>
              <span className="muted small">{audience}</span>
            </ActionForm>
          ) : (
            <div className="card">
              <h2>Monthly plan</h2>
              {plan ? (
                <>
                  <p><b>Focus:</b> {plan.focus}</p>
                  <ul>{plan.goals.map((g) => <li key={g}>{g}</li>)}</ul>
                  <p className="muted">{plan.notes}</p>
                </>
              ) : <p className="muted">Not published yet.</p>}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

async function YearlyTab({ teamId, canEdit, editing, year, season, sport }: { teamId: string; canEdit: boolean; editing: boolean; year?: string; season?: string | null; sport: SportProfile }) {
  const cal = year && /^\d{4}$/.test(year) ? year : String(new Date().getFullYear());
  const program = await YearlyProgram.findOne({ teamId, season: cal }).lean();
  const nav = (n: number) => `/teams/${teamId}?tab=yearly&year=${Number(cal) + n}`;
  const view = <YearView months={program?.months.map((m) => ({ month: m.month ?? 0, theme: m.theme, goals: m.goals, keySkills: m.keySkills })) ?? []} edit={editing} sport={sport} />;
  const here = `/teams/${teamId}?tab=yearly&year=${cal}`;
  return (
    <>
      <Pager prev={nav(-1)} next={nav(1)} label={`Development program · January–December ${cal}`}
        action={canEdit && (editing
          ? <Link className="btn secondary sm" href={here}>Done editing</Link>
          : <Link className="btn sm" href={`${here}&edit=1`}><Icon name="pencil" size={16} /> Edit program</Link>)} />
      {season && <p className="muted small">Runs on the calendar year. The team's season is {season}, so it spans two programs.</p>}
      {editing ? (
        <ActionForm key={cal} action={saveYearlyProgram.bind(null, teamId, cal)} success="Yearly program saved" guard>
          {view}
          <div className="savebar"><SubmitButton>Save yearly program</SubmitButton></div>
        </ActionForm>
      ) : view}
    </>
  );
}

async function ShareTab({ teamId, token }: { teamId: string; token?: string | null }) {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return (
    <div className="card stack narrow">
      <h2>Public read-only link</h2>
      <p className="muted">
        Anyone with this link sees the team's practices and plans, without an account. Player names and emails are not shown.
      </p>
      {token ? (
        <>
          <div className="row">
            <input readOnly value={`${origin}/s/${token}`} aria-label="Share link" className="grow" />
            <Link href={`/s/${token}`} className="btn secondary" target="_blank">Open</Link>
          </div>
          <form action={setShareLink.bind(null, teamId, false)}>
            <ConfirmButton message="Turn off this link? Anyone using it will lose access. A new link can be created later.">Turn off link</ConfirmButton>
          </form>
        </>
      ) : (
        <form action={setShareLink.bind(null, teamId, true)}><SubmitButton pending="Creating…">Create share link</SubmitButton></form>
      )}
    </div>
  );
}
