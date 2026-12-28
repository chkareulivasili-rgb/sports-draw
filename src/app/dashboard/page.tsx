import Link from "next/link";
import AlarmNudge from "@/components/AlarmNudge";
import { mapsLink, RsvpButtons } from "@/components/FamilyPanel";
import { gameDays, gameEvent, gamePath, practiceEvent } from "@/lib/events";
import { createTeam } from "@/actions/team";
import { SubmitButton } from "@/components/forms";
import Icon from "@/components/Icon";
import Avatar from "@/components/Avatar";
import PhotoPicker from "@/components/PhotoPicker";
import { photosOn } from "@/lib/cloudinary";
import { ageOn, sideFor, teamTheme } from "@/lib/age";
import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { addDays, parseYmd, relDay } from "@/lib/dates";
import { Academy, Player, Practice, Team, Ride, Rsvp } from "@/lib/models";
import { inSports, SPORTS } from "@/lib/sports";

const THEME_LABEL = { kids: "Kids", adults: "Adults", neutral: "Mixed ages" } as const;
const startOfToday = () => new Date(new Date().setHours(0, 0, 0, 0));

/** "U10 Tigers" → "U10", "Team 1" → "T1", "Senior Squad" → "SS". */
function badge(name: string) {
  return name.match(/\bU\d{1,2}\b/i)?.[0].toUpperCase() ?? name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

async function teamSummaries(teamFilter: object) {
  const teams = await Team.find(teamFilter).sort({ name: 1 }).lean();
  const ids = teams.map((t) => t._id);
  const [players, next] = await Promise.all([
    Player.find({ teamIds: { $in: ids } }, { teamIds: 1, birthDate: 1 }).lean(),
    Practice.find({ teamId: { $in: ids }, date: { $gte: startOfToday() } }).sort({ date: 1 }).lean(),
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
      <div className="team-badge" aria-hidden="true">{badge(t.name)}</div>
      <div>
        <h3 className="card-title">{t.name}</h3>
        <div className="muted small">{t.sport} · {t.count} players</div>
      </div>
      <div className="team-stats">
        <span className={`tag ${t.theme}`}>{THEME_LABEL[t.theme]}</span>
        {t.next ? (
          <span className="next-up"><Icon name="clock" size={14} /> {relDay(t.next.date)}, {t.next.startTime}</span>
        ) : (
          <span className="muted small">No practice scheduled</span>
        )}
      </div>
    </Link>
  );
}

export default async function Dashboard() {
  const user = await requireUser();
  await dbConnect();

  if (user.academyId) {
    const academy = await Academy.findById(user.academyId).lean();
    // Staff see only teams in their own sports.
    const teams = (await teamSummaries({ academyId: user.academyId })).filter((t) => inSports(t.sport, user.sports));
    const mine = teams.filter((t) => user.role === "admin" || t.coachIds.includes(user.id));
    const others = teams.filter((t) => !mine.includes(t));
    return (
      <>
        <div className="page-head">
          <div>
            <div className="crumbs">{academy?.photo && <Avatar photo={academy.photo} name={academy.name} logo sm />} {academy?.name}</div>
            <h1>{user.role === "admin" ? "All teams" : "My teams"}</h1>
          </div>
        </div>
        <h2 className="sr-only">Teams</h2>
        <div className="teams">{mine.map((t) => <TeamCard key={t.id} t={t} />)}</div>
        {others.length > 0 && (
          <section className="section">
            <h2>Other teams in the academy</h2>
            <div className="teams">{others.map((t) => <TeamCard key={t.id} t={t} />)}</div>
          </section>
        )}
        <details className="card section create">
          <summary><Icon name="plus" size={16} /> Create a team</summary>
          <form action={createTeam} className="grid4">
            <label className="fld"><span>Team name</span><input name="name" required maxLength={60} placeholder="Any name, e.g. Team 1" /></label>
            <label className="fld"><span>Sport</span>
              {user.sports.length ? (
                <select name="sport" defaultValue={SPORTS.find((s) => s.key === user.sports[0])?.name}>
                  {SPORTS.filter((s) => user.sports.includes(s.key)).map((s) => <option key={s.key}>{s.name}</option>)}
                </select>
              ) : <input name="sport" placeholder="Football" />}
            </label>
            <label className="fld"><span>Season</span><input name="season" placeholder="2026/27" /></label>
            <label className="fld"><span>Team color</span><input name="color" type="color" defaultValue="#2563eb" /></label>
            <div className="end"><SubmitButton pending="Creating…">Create team</SubmitButton></div>
          </form>
        </details>
      </>
    );
  }

  // Parent / player: one card per child (or yourself) with their own upcoming practices.
  const players = await Player.find({ $or: [{ userId: user.id }, { parentUserIds: user.id }] }).lean();
  const teamIds = players.flatMap((p) => p.teamIds);
  const [teams, upcoming] = await Promise.all([
    Team.find({ _id: { $in: teamIds } }).lean(),
    Practice.find({ teamId: { $in: teamIds }, date: { $gte: startOfToday() } }).sort({ date: 1 }).limit(60).lean(),
  ]);
  const teamById = new Map(teams.map((t) => [String(t._id), t]));
  const games = await gameDays(teamIds, startOfToday(), addDays(startOfToday(), 21));
  const keys = [...upcoming.map((p) => practiceEvent(p._id)), ...games.map((g) => gameEvent(g.teamId, g.date))];
  const [rsvps, rides] = await Promise.all([
    Rsvp.find({ event: { $in: keys }, playerId: { $in: players.map((p) => p._id) } }).lean(),
    Ride.find({ event: { $in: keys } }, { event: 1, kind: 1, seats: 1, riders: 1 }).lean(),
  ]);
  const replyOf = (ev: string, pl: unknown) => rsvps.find((r) => r.event === ev && String(r.playerId) === String(pl))?.status;
  const seatsAt = (ev: string) => rides.filter((r) => r.event === ev && r.kind === "offer").reduce((n, r) => n + r.seats - r.riders.length, 0);
  const asksAt = (ev: string) => rides.filter((r) => r.event === ev && r.kind === "ask").length;
  /** Reply buttons, directions and carpool link under an upcoming practice or game. */
  const extras = (ev: string, kid: { id: string; name: string }, place: string, href: string) => (
    <div className="np-extra">
      <RsvpButtons event={ev} kid={kid} status={replyOf(ev, kid.id)} />
      <div className="row">
        {place && <a className="btn ghost sm" href={mapsLink(place)} target="_blank" rel="noreferrer"><Icon name="pin" size={14} /> Directions</a>}
        <Link className="btn ghost sm" href={`${href}#carpool`}>
          <Icon name="users" size={14} /> Carpool{seatsAt(ev) > 0 ? ` · ${seatsAt(ev)} seats` : asksAt(ev) ? ` · ${asksAt(ev)} asking` : ""}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <div className="page-head"><div><h1>Hi, {user.name.split(" ")[0]}</h1><div className="muted">Practices and games for {players.length === 1 ? "your team" : "each of your players"}.</div></div>{players.length > 0 && <Link href="/account#calendar" className="btn secondary"><Icon name="calendar" size={16} /> Add to my calendar</Link>}</div>
      {players.length > 0 && <AlarmNudge />}
      {players.length === 0 ? (
        <div className="card empty">
          <p>No teams yet. Ask your coach to add <b>{user.email}</b> to your or your child's player profile.</p>
          <p className="small">Are you a coach? <Link href="/onboarding">Create an academy</Link>.</p>
        </div>
      ) : (
        <div className="children">
          {players.map((p) => {
            const side = sideFor(p.birthDate);
            const isMe = String(p.userId) === user.id;
            const mine = upcoming.filter((pr) => p.teamIds.some((t) => String(t) === String(pr.teamId))).slice(0, 4);
            const [next, ...later] = mine;
            const team = (id: unknown) => teamById.get(String(id));
            return (
              <section key={String(p._id)} className={`card child-card theme-${side}`}>
                <div className="child-head">
                  <Avatar photo={p.photo} name={`${p.firstName} ${p.lastName}`} color={team(p.teamIds[0])?.color} />
                  <div className="grow">
                    <h2 className="card-title">{p.firstName} {p.lastName}{isMe && <span className="muted small"> (you)</span>}</h2>
                    <div className="muted small">Age {ageOn(p.birthDate)} · <span className={`tag ${side}`}>{side === "kids" ? "Kids" : "Adults"}</span></div>
                  </div>
                  <div className="row">
                    {photosOn() && <PhotoPicker kind="player" playerId={String(p._id)} has={!!p.photo} of={p.firstName} />}
                    {p.teamIds.map((tid) => (
                      <Link key={String(tid)} href={`/teams/${tid}`} className="btn secondary sm">{team(tid)?.name}</Link>
                    ))}
                  </div>
                </div>
                {next ? (
                  <Link href={`/teams/${next.teamId}/practices/${next._id}`} className="next-practice">
                    <span className="np-when">{relDay(next.date)}</span>
                    <span className="np-time num">{next.startTime}–{next.endTime}</span>
                    <span className="np-where"><Icon name="pin" size={14} /> {next.location || "Location to be announced"}</span>
                    <span className="np-team muted small">{team(next.teamId)?.name}</span>
                  </Link>
                ) : <p className="muted">No upcoming practices.</p>}
                {next && extras(practiceEvent(next._id), { id: String(p._id), name: p.firstName }, next.location, `/teams/${next.teamId}/practices/${next._id}`)}
                {(() => {
                  const g = games.find((x) => p.teamIds.some((t) => String(t) === x.teamId));
                  if (!g) return null;
                  const href = gamePath(g.teamId, g.date);
                  return (
                    <div className="next-game">
                      <Link href={href} className="ng-main">
                        <span className="ng-kind"><Icon name="trophy" size={14} /> {g.kind === "tournament" ? "Tournament" : "Next game"}</span>
                        <b>{relDay(parseYmd(g.date))}{g.time && <span className="num"> · {g.time}</span>}</b>
                        <span className="muted small">{team(g.teamId)?.name}{g.opponent && ` ${g.kind === "tournament" ? "at" : "vs"} ${g.opponent}`}{g.place && ` · ${g.place}`}</span>
                      </Link>
                      {extras(gameEvent(g.teamId, g.date), { id: String(p._id), name: p.firstName }, g.place, href)}
                    </div>
                  );
                })()}
                {later.length > 0 && (
                  <ul className="later">
                    {later.map((pr) => (
                      <li key={String(pr._id)}>
                        <Link href={`/teams/${pr.teamId}/practices/${pr._id}`}>
                          <b>{relDay(pr.date)}</b> <span className="num">{pr.startTime}</span> <span className="muted">{pr.location}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
