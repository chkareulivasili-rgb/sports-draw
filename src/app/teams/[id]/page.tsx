import Link from "next/link";
import { headers } from "next/headers";
import {
  addPlayer, createPractice, removePlayer, saveMonthlyPlan, saveWeeklyPlan, saveYearlyProgram, setShareLink,
} from "@/actions/team";
import { MonthCalendar, WeekGrid, YearView } from "@/components/PlanViews";
import { getTeamAccess } from "@/lib/access";
import { ageOn, ageWarning, sideFor, teamTheme } from "@/lib/age";
import { addDays, fmtDate, mondayOf, monthLabel, parseYmd, shiftMonth, ym, ymd } from "@/lib/dates";
import { MonthlyPlan, Player, Practice, WeeklyPlan, YearlyProgram } from "@/lib/models";

const TABS = [
  ["players", "👥 Players"],
  ["practices", "🏋️ Practices"],
  ["weekly", "📅 Weekly plan"],
  ["monthly", "🗓️ Monthly plan"],
  ["yearly", "🧭 Yearly program"],
  ["share", "🔗 Share"],
] as const;

export default async function TeamPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; week?: string; month?: string; year?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { team, canEdit } = await getTeamAccess(id);
  const tab = TABS.some(([t]) => t === sp.tab) ? sp.tab! : "weekly";
  const players = await getPlayers(String(team._id));
  const theme = teamTheme(players.map((p) => p.birthDate));
  const base = `/teams/${id}`;

  return (
    <div className={`theme-${theme}`}>
      <div className="page-head">
        <div>
          <div className="crumbs"><Link href="/dashboard">Dashboard</Link> / {team.name}</div>
          <h1>
            <span className="team-dot" style={{ background: team.color }} /> {team.name}{" "}
            <span className={`tag ${theme}`}>{theme === "kids" ? "Kids 6–16" : theme === "adults" ? "Adults 17–45" : "Mixed ages"}</span>
          </h1>
          <div className="muted">{team.sport}{team.season ? ` · Season ${team.season}` : ""} · {players.length} players{!canEdit && " · view only"}</div>
        </div>
      </div>
      <nav className="tabs">
        {TABS.filter(([t]) => t !== "share" || canEdit).map(([t, label]) => (
          <Link key={t} href={`${base}?tab=${t}`} className={tab === t ? "active" : ""}>{label}</Link>
        ))}
      </nav>

      {tab === "players" && <PlayersTab teamId={id} players={players} canEdit={canEdit} />}
      {tab === "practices" && <PracticesTab teamId={id} canEdit={canEdit} />}
      {tab === "weekly" && <WeeklyTab teamId={id} canEdit={canEdit} week={sp.week} />}
      {tab === "monthly" && <MonthlyTab teamId={id} canEdit={canEdit} month={sp.month} />}
      {tab === "yearly" && <YearlyTab teamId={id} canEdit={canEdit} year={sp.year} />}
      {tab === "share" && canEdit && <ShareTab teamId={id} token={team.shareToken} />}
    </div>
  );
}

const getPlayers = (teamId: string) => Player.find({ teamIds: teamId }).sort({ lastName: 1 }).lean();
type PlayerDoc = Awaited<ReturnType<typeof getPlayers>>[number];

function PlayersTab({ teamId, players, canEdit }: { teamId: string; players: PlayerDoc[]; canEdit: boolean }) {
  return (
    <>
      <div className="card">
        <table className="table">
          <thead><tr><th>Name</th><th>Born</th><th>Age</th><th>Group</th><th>Player email</th><th>Parent emails</th>{canEdit && <th />}</tr></thead>
          <tbody>
            {players.map((p) => {
              const side = sideFor(p.birthDate);
              const warn = ageWarning(p.birthDate);
              return (
                <tr key={String(p._id)}>
                  <td><b>{p.firstName} {p.lastName}</b></td>
                  <td>{ymd(new Date(p.birthDate))}</td>
                  <td>{ageOn(p.birthDate)} {warn && <span className="warn" title={warn}>⚠️ {warn}</span>}</td>
                  <td><span className={`tag ${side}`}>{side === "kids" ? "Kids" : "Adults"}</span></td>
                  <td className="small">{p.email ?? "—"} {p.userId && <span className="linked">linked</span>}</td>
                  <td className="small">
                    {p.parentEmails.join(", ") || "—"} {p.parentUserIds.length > 0 && <span className="linked">linked</span>}
                  </td>
                  {canEdit && (
                    <td>
                      <form action={removePlayer.bind(null, teamId, String(p._id))}>
                        <button className="danger sm" type="submit">Remove</button>
                      </form>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {players.length === 0 && <p className="muted">No players yet.</p>}
      </div>
      {canEdit && (
        <form action={addPlayer.bind(null, teamId)} className="card grid4" style={{ marginTop: "1rem" }}>
          <h3 className="span-all">Add player</h3>
          <label className="fld"><span>First name</span><input name="firstName" required /></label>
          <label className="fld"><span>Last name</span><input name="lastName" required /></label>
          <label className="fld"><span>Birth date</span><input name="birthDate" type="date" required /></label>
          <label className="fld"><span>Player email (optional)</span><input name="email" type="email" /></label>
          <label className="fld span2"><span>Parent emails (comma separated, for kids)</span><input name="parentEmails" /></label>
          <div className="span2 end"><button type="submit">Add player</button></div>
          <p className="muted small span-all">
            When someone signs up with one of these emails, they're linked automatically and see this team's schedule.
          </p>
        </form>
      )}
    </>
  );
}

async function PracticesTab({ teamId, canEdit }: { teamId: string; canEdit: boolean }) {
  const practices = await Practice.find({ teamId }).sort({ date: 1 }).lean();
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const upcoming = practices.filter((p) => p.date >= today);
  const past = practices.filter((p) => p.date < today).reverse();
  const row = (p: (typeof practices)[number]) => {
    const mins = p.blocks.reduce((s, b) => s + (b.durationMin ?? 0), 0);
    const present = p.attendance.filter((a) => a.status === "present" || a.status === "late").length;
    return (
      <Link key={String(p._id)} href={`/teams/${teamId}/practices/${p._id}`} className="practice-row">
        <div className="date-box"><b>{new Date(p.date).getDate()}</b><span>{fmtDate(p.date).split(" ")[0]}</span></div>
        <div>
          <b>{fmtDate(p.date)} · {p.startTime}–{p.endTime}</b>
          <div className="muted small">{p.location} · {p.blocks.length} drills · {mins} min</div>
          <div className="small">{p.goals.join(" · ")}</div>
        </div>
        {p.attendance.length > 0 && <span className="pill">✓ {present}/{p.attendance.length}</span>}
      </Link>
    );
  };
  return (
    <>
      {canEdit && (
        <form action={createPractice.bind(null, teamId)} className="card grid4" style={{ marginBottom: "1rem" }}>
          <label className="fld"><span>Date</span><input type="date" name="date" defaultValue={ymd(new Date())} required /></label>
          <label className="fld"><span>Start</span><input type="time" name="startTime" defaultValue="17:00" /></label>
          <label className="fld"><span>End</span><input type="time" name="endTime" defaultValue="18:30" /></label>
          <label className="fld"><span>Location</span><input name="location" /></label>
          <div><button type="submit">+ New practice</button></div>
        </form>
      )}
      <h2>Upcoming</h2>
      <div className="practice-list">{upcoming.map(row)}</div>
      {upcoming.length === 0 && <p className="muted">No upcoming practices.</p>}
      <h2 style={{ marginTop: "1.4rem" }}>Past</h2>
      <div className="practice-list">{past.map(row)}</div>
    </>
  );
}

async function WeeklyTab({ teamId, canEdit, week }: { teamId: string; canEdit: boolean; week?: string }) {
  const start = mondayOf(week ? parseYmd(week) : new Date());
  const weekStart = ymd(start);
  const [plan, practices] = await Promise.all([
    WeeklyPlan.findOne({ teamId, weekStart }).lean(),
    Practice.find({ teamId, date: { $gte: start, $lt: addDays(start, 7) } }).lean(),
  ]);
  const nav = (n: number) => `/teams/${teamId}?tab=weekly&week=${ymd(addDays(start, 7 * n))}`;
  const grid = <WeekGrid weekStart={weekStart} days={plan?.days ?? []} practices={practices} teamId={teamId} edit={canEdit} />;
  return (
    <>
      <div className="toolbar">
        <Link className="btn secondary sm" href={nav(-1)}>← Prev</Link>
        <strong>Week of {fmtDate(start)}</strong>
        <Link className="btn secondary sm" href={nav(1)}>Next →</Link>
        <Link className="btn secondary sm" href={`/teams/${teamId}?tab=weekly`}>This week</Link>
        {plan?.publishedAt && <span className="muted small">Published {fmtDate(plan.publishedAt)}</span>}
      </div>
      {canEdit ? (
        <form action={saveWeeklyPlan.bind(null, teamId, weekStart)}>
          {grid}
          <div className="savebar"><button type="submit">Save & publish weekly plan</button></div>
        </form>
      ) : (
        plan ? grid : <div className="card empty">No weekly plan published for this week.</div>
      )}
    </>
  );
}

async function MonthlyTab({ teamId, canEdit, month }: { teamId: string; canEdit: boolean; month?: string }) {
  const m = month && /^\d{4}-\d{2}$/.test(month) ? month : ym(new Date());
  const [y, mm] = m.split("-").map(Number);
  const [plan, practices] = await Promise.all([
    MonthlyPlan.findOne({ teamId, month: m }).lean(),
    Practice.find({ teamId, date: { $gte: new Date(y, mm - 1, 1), $lt: new Date(y, mm, 1) } }).lean(),
  ]);
  const nav = (n: number) => `/teams/${teamId}?tab=monthly&month=${shiftMonth(m, n)}`;
  return (
    <>
      <div className="toolbar">
        <Link className="btn secondary sm" href={nav(-1)}>← Prev</Link>
        <strong>{monthLabel(m)}</strong>
        <Link className="btn secondary sm" href={nav(1)}>Next →</Link>
        <span className="pill">{practices.length} practices</span>
      </div>
      <div className="month-layout">
        <MonthCalendar month={m} practices={practices} teamId={teamId} />
        <div className="side">
          {canEdit ? (
            <form action={saveMonthlyPlan.bind(null, teamId, m)} className="card stack">
              <h3>Monthly plan</h3>
              <label className="fld"><span>Focus</span><input name="focus" defaultValue={plan?.focus ?? ""} /></label>
              <label className="fld"><span>Goals (one per line)</span><textarea name="goals" rows={4} defaultValue={plan?.goals.join("\n")} /></label>
              <label className="fld"><span>Notes</span><textarea name="notes" rows={4} defaultValue={plan?.notes ?? ""} /></label>
              <button type="submit">Save & publish</button>
            </form>
          ) : (
            <div className="card">
              <h3>Monthly plan</h3>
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

async function YearlyTab({ teamId, canEdit, year }: { teamId: string; canEdit: boolean; year?: string }) {
  const season = year && /^\d{4}$/.test(year) ? year : String(new Date().getFullYear());
  const program = await YearlyProgram.findOne({ teamId, season }).lean();
  const nav = (n: number) => `/teams/${teamId}?tab=yearly&year=${Number(season) + n}`;
  const view = <YearView months={program?.months.map((m) => ({ month: m.month ?? 0, theme: m.theme, goals: m.goals, keySkills: m.keySkills })) ?? []} edit={canEdit} />;
  return (
    <>
      <div className="toolbar">
        <Link className="btn secondary sm" href={nav(-1)}>← {Number(season) - 1}</Link>
        <strong>Development program {season}</strong>
        <Link className="btn secondary sm" href={nav(1)}>{Number(season) + 1} →</Link>
      </div>
      {canEdit ? (
        <form action={saveYearlyProgram.bind(null, teamId, season)}>
          {view}
          <div className="savebar"><button type="submit">Save yearly program</button></div>
        </form>
      ) : view}
    </>
  );
}

async function ShareTab({ teamId, token }: { teamId: string; token?: string | null }) {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return (
    <div className="card stack" style={{ maxWidth: 640 }}>
      <h3>Public read-only link</h3>
      <p className="muted">
        Anyone with this link can see the team's practices and plans, without an account. Player names and emails are not shown.
      </p>
      {token ? (
        <>
          <div className="row">
            <input readOnly value={`${origin}/s/${token}`} />
            <Link href={`/s/${token}`} className="btn secondary" target="_blank">Open</Link>
          </div>
          <form action={setShareLink.bind(null, teamId, false)}><button className="danger" type="submit">Turn off link</button></form>
        </>
      ) : (
        <form action={setShareLink.bind(null, teamId, true)}><button type="submit">Create share link</button></form>
      )}
    </div>
  );
}
