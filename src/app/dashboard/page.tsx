import Link from "next/link";
import { createTeam } from "@/actions/team";
import { ageOn, sideFor, teamTheme } from "@/lib/age";
import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { Academy, Player, Practice, Team } from "@/lib/models";

const THEME_LABEL = { kids: "Kids", adults: "Adults", neutral: "Mixed ages" } as const;

async function teamSummaries(teamFilter: object) {
  const teams = await Team.find(teamFilter).sort({ name: 1 }).lean();
  const ids = teams.map((t) => t._id);
  const [players, next] = await Promise.all([
    Player.find({ teamIds: { $in: ids } }, { teamIds: 1, birthDate: 1 }).lean(),
    Practice.find({ teamId: { $in: ids }, date: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } }).sort({ date: 1 }).lean(),
  ]);
  return teams.map((t) => {
    const tp = players.filter((p) => p.teamIds.some((x) => String(x) === String(t._id)));
    return {
      id: String(t._id),
      name: t.name,
      sport: t.sport,
      color: t.color,
      coachIds: t.coachIds.map(String),
      count: tp.length,
      theme: teamTheme(tp.map((p) => p.birthDate)),
      next: next.find((p) => String(p.teamId) === String(t._id)),
    };
  });
}

function TeamCard({ t }: { t: Awaited<ReturnType<typeof teamSummaries>>[number] }) {
  return (
    <Link href={`/teams/${t.id}`} className="team-card" style={{ ["--team" as string]: t.color }}>
      <div className="team-badge">{t.name.slice(0, 2).toUpperCase()}</div>
      <div>
        <h3>{t.name}</h3>
        <div className="muted small">{t.sport}</div>
      </div>
      <div className="team-stats">
        <span className={`tag ${t.theme}`}>{THEME_LABEL[t.theme]}</span>
        <span className="chip">👥 {t.count} players</span>
        {t.next && <span className="chip">📅 {fmtDate(t.next.date)} {t.next.startTime}</span>}
      </div>
    </Link>
  );
}

export default async function Dashboard() {
  const user = await requireUser();
  await dbConnect();

  if (user.academyId) {
    const academy = await Academy.findById(user.academyId).lean();
    const teams = await teamSummaries({ academyId: user.academyId });
    const mine = teams.filter((t) => user.role === "admin" || t.coachIds.includes(user.id));
    const others = teams.filter((t) => !mine.includes(t));
    return (
      <>
        <div className="page-head">
          <div>
            <div className="crumbs">{academy?.name}</div>
            <h1>{user.role === "admin" ? "All teams" : "My teams"}</h1>
          </div>
        </div>
        <div className="teams">
          {mine.map((t) => <TeamCard key={t.id} t={t} />)}
        </div>
        {others.length > 0 && (
          <>
            <h2 style={{ marginTop: "1.6rem" }}>Other teams in the academy</h2>
            <div className="teams">{others.map((t) => <TeamCard key={t.id} t={t} />)}</div>
          </>
        )}
        <details className="card" style={{ marginTop: "1.6rem" }}>
          <summary><b>+ Create a team</b></summary>
          <form action={createTeam} className="grid4" style={{ marginTop: ".8rem" }}>
            <label className="fld"><span>Team name</span><input name="name" required placeholder="U12 Tigers" /></label>
            <label className="fld"><span>Sport</span><input name="sport" placeholder="Football" /></label>
            <label className="fld"><span>Season</span><input name="season" placeholder="2026/27" /></label>
            <label className="fld"><span>Color</span><input name="color" type="color" defaultValue="#3b5bdb" /></label>
            <div><button type="submit">Create team</button></div>
          </form>
        </details>
      </>
    );
  }

  // Parent / player view
  const players = await Player.find({ $or: [{ userId: user.id }, { parentUserIds: user.id }] }).lean();
  const teamIds = players.flatMap((p) => p.teamIds);
  const [teams, upcoming] = await Promise.all([
    Team.find({ _id: { $in: teamIds } }).lean(),
    Practice.find({ teamId: { $in: teamIds }, date: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } }).sort({ date: 1 }).limit(12).lean(),
  ]);
  const teamName = new Map(teams.map((t) => [String(t._id), t]));

  return (
    <>
      <div className="page-head"><div><h1>Hi, {user.name.split(" ")[0]} 👋</h1></div></div>
      {players.length === 0 ? (
        <div className="card empty">
          <div className="big">🕐</div>
          <p>No teams yet. Ask your coach to add <b>{user.email}</b> to your or your child's player profile.</p>
          <p className="small">Are you a coach? <Link href="/onboarding">Create an academy</Link>.</p>
        </div>
      ) : (
        <>
          <div className="teams">
            {players.map((p) => {
              const side = sideFor(p.birthDate);
              const isMe = String(p.userId) === user.id;
              return (
                <div key={String(p._id)} className={`card theme-${side} person-card`}>
                  <div className="row">
                    <span className="emoji-lg">{side === "kids" ? "🧒" : "🏃"}</span>
                    <div>
                      <h3>{p.firstName} {p.lastName} {isMe && <span className="muted small">(you)</span>}</h3>
                      <div className="muted small">Age {ageOn(p.birthDate)} · <span className={`tag ${side}`}>{side === "kids" ? "Kids" : "Adults"}</span></div>
                    </div>
                  </div>
                  <div className="row" style={{ marginTop: ".6rem" }}>
                    {p.teamIds.map((tid) => (
                      <Link key={String(tid)} href={`/teams/${tid}`} className="btn secondary sm">{teamName.get(String(tid))?.name}</Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <h2 style={{ marginTop: "1.6rem" }}>Upcoming practices</h2>
          <div className="card">
            <table className="table">
              <tbody>
                {upcoming.map((pr) => (
                  <tr key={String(pr._id)}>
                    <td>{fmtDate(pr.date)}</td>
                    <td>{pr.startTime}–{pr.endTime}</td>
                    <td><Link href={`/teams/${pr.teamId}/practices/${pr._id}`}>{teamName.get(String(pr.teamId))?.name}</Link></td>
                    <td className="muted">{pr.location}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
