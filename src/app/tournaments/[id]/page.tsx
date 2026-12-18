import Link from "next/link";
import { notFound } from "next/navigation";
import { isValidObjectId } from "mongoose";
import {
  addTournamentTeam, removeTournamentTeam, resetDraw, runDraw, saveResults,
} from "@/actions/tournament";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import Icon from "@/components/Icon";
import { teamTheme } from "@/lib/age";
import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { Academy, Player, Team, Tournament } from "@/lib/models";
import { inSports } from "@/lib/sports";
import { standings } from "@/lib/tournament";

export default async function TournamentPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ reveal?: string }> }) {
  const { id } = await params;
  const { reveal } = await searchParams;
  const user = await requireUser();
  await dbConnect();
  if (!isValidObjectId(id)) notFound();
  const t = await Tournament.findById(id).lean();
  if (!t) notFound();
  const isOrganizer = user.academyId === String(t.organizerAcademyId);

  const [allTeams, academies, players] = await Promise.all([
    Team.find().sort({ name: 1 }).lean(), Academy.find().lean(), Player.find({}, { teamIds: 1, birthDate: 1 }).lean(),
  ]);
  // Age side per team (kids / adults / mixed) so kids and adults aren't mixed by accident.
  const sideOf = (tid: unknown) => teamTheme(players.filter((p) => p.teamIds.some((x) => String(x) === String(tid))).map((p) => p.birthDate));
  const SIDE = { kids: "Kids", adults: "Adults", neutral: "Mixed" } as const;
  const sides = new Set(t.teamIds.map((x) => sideOf(x)));
  const mixed = sides.has("kids") && (sides.has("adults") || sides.has("neutral"));
  const played = t.fixtures.filter((f) => f.homeScore != null && f.awayScore != null).length;
  const acName = new Map(academies.map((a) => [String(a._id), a.name]));
  const teamById = new Map(allTeams.map((x) => [String(x._id), x]));
  const name = (tid: unknown) => teamById.get(String(tid))?.name ?? "?";
  const color = (tid: unknown) => teamById.get(String(tid))?.color ?? "#999";
  const inT = new Set(t.teamIds.map(String));
  // Only teams in the user's sports can be added.
  const available = allTeams.filter((x) => !inT.has(String(x._id)) && inSports(x.sport, user.sports));

  return (
    <>
      <div className="page-head">
        <div>
          <div className="crumbs"><Link href="/tournaments">Tournaments</Link> / {t.name}</div>
          <h1>{t.name}</h1>
          <div className="muted">
            {t.sport} · Organized by {acName.get(String(t.organizerAcademyId))}
            {t.startDate && ` · ${fmtDate(t.startDate)}`} · {t.teamIds.length} teams
          </div>
        </div>
        {isOrganizer && t.status !== "draft" && (
          <form action={resetDraw.bind(null, id)}>
            <ConfirmButton
              className="link-danger"
              message={played ? `Redo the draw? This deletes all ${played} entered results and the fixtures. It can't be undone.` : "Redo the draw? Groups and fixtures will be generated again."}
            >
              <Icon name="shuffle" size={16} /> Redo draw{played ? ` (deletes ${played} results)` : ""}
            </ConfirmButton>
          </form>
        )}
      </div>
      {mixed && (
        <p className="notice" role="note"><Icon name="alert" size={16} /> This tournament mixes kids' teams with adult or mixed-age teams. Check that is intended.</p>
      )}

      {t.status === "draft" ? (
        <div className="month-layout">
          <form action={runDraw.bind(null, id)} className="card">
            <div className="toolbar">
              <h2 className="flush">Teams</h2>
              <span className="spacer" />
              {isOrganizer && (
                <>
                  <label className="row small">Groups <input name="groupCount" type="number" min={1} defaultValue={t.groupCount} style={{ width: 70 }} /></label>
                  <SubmitButton pending="Drawing…"><Icon name="shuffle" size={16} /> Run the draw</SubmitButton>
                </>
              )}
            </div>
            <div className="table-wrap"><table className="table">
              <thead><tr><th>Team</th><th>Academy</th>{isOrganizer && <><th>Pot (optional)</th><th /></>}</tr></thead>
              <tbody>
                {t.teamIds.map((tid) => {
                  const team = teamById.get(String(tid));
                  return (
                    <tr key={String(tid)}>
                      <td><span className="team-dot" style={{ background: color(tid) }} /> {name(tid)} <span className={`tag ${sideOf(tid)}`}>{SIDE[sideOf(tid)]}</span></td>
                      <td className="muted small">{team && acName.get(String(team.academyId))}</td>
                      {isOrganizer && (
                        <>
                          <td><input name={`pot_${tid}`} type="number" min={1} max={8} className="num-input" aria-label={`Pot for ${name(tid)}`} /></td>
                          <td>
                            <button formAction={removeTournamentTeam.bind(null, id, String(tid))} className="link-danger sm" type="submit">Remove</button>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
            {isOrganizer && <p className="muted small">Pots seed the draw: teams in the same pot go to different groups.</p>}
          </form>
          {isOrganizer && (
            <ActionForm action={addTournamentTeam.bind(null, id)} success="Team added" className="card stack">
              <h2>Add a team</h2>
              <p className="muted small">Any team in the app, from any academy. Age group is shown in brackets.</p>
              <label className="sr-only" htmlFor="teamId">Team to add</label>
              <select id="teamId" name="teamId" required defaultValue="">
                <option value="" disabled>Choose a team…</option>
                {academies.map((a) => (
                  <optgroup key={String(a._id)} label={a.name}>
                    {available.filter((x) => String(x.academyId) === String(a._id)).map((x) => (
                      <option key={String(x._id)} value={String(x._id)}>{x.name} ({SIDE[sideOf(x._id)]})</option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <SubmitButton className="secondary" pending="Adding…"><Icon name="plus" size={16} /> Add team</SubmitButton>
            </ActionForm>
          )}
        </div>
      ) : (
        <ActionForm action={saveResults.bind(null, id)} success="Results saved" guard={isOrganizer}>
          <div className="groups">
            {t.groups.map((g, gi) => {
              const table = standings(g.teamIds.map(String), t.fixtures.filter((f) => f.groupIndex === gi));
              const fixtures = t.fixtures.filter((f) => f.groupIndex === gi);
              const rounds = [...new Set(fixtures.map((f) => f.round ?? 1))].sort((a, b) => a - b);
              return (
                <div key={g.name} className={`card group ${reveal ? "reveal" : ""}`} style={{ animationDelay: `${gi * 0.25}s` }}>
                  <h2>{g.name}</h2>
                  <table className="table standings">
                    <thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead>
                    <tbody>
                      {table.map((r, i) => (
                        <tr key={r.teamId} className={reveal ? "reveal" : ""} style={{ animationDelay: `${gi * 0.25 + i * 0.35}s` }}>
                          <td>{i + 1}</td>
                          <td><span className="team-dot" style={{ background: color(r.teamId) }} /> {name(r.teamId)}</td>
                          <td>{r.p}</td><td>{r.w}</td><td>{r.d}</td><td>{r.l}</td><td>{r.gf - r.ga}</td><td><b>{r.pts}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {rounds.map((rd) => (
                    <div key={rd} className="round">
                      <div className="muted small">Round {rd}</div>
                      {fixtures.filter((f) => (f.round ?? 1) === rd).map((f) => (
                        <div key={String(f._id)} className={`fixture ${f.homeScore == null ? "unplayed" : "played"}`}>
                          <span className="home">{name(f.homeTeamId)}</span>
                          {isOrganizer ? (
                            <>
                              <input name={`h_${f._id}`} type="number" min={0} defaultValue={f.homeScore ?? ""} placeholder="–" aria-label={`${name(f.homeTeamId)} score`} />
                              <span>:</span>
                              <input name={`a_${f._id}`} type="number" min={0} defaultValue={f.awayScore ?? ""} placeholder="–" aria-label={`${name(f.awayTeamId)} score`} />
                            </>
                          ) : (
                            <b className="score">{f.homeScore ?? "–"} : {f.awayScore ?? "–"}</b>
                          )}
                          <span className="away">{name(f.awayTeamId)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
          {isOrganizer && (
            <div className="savebar">
              <SubmitButton>Save results</SubmitButton>
              <span className="muted small">Enter both scores for a played match. Leave both empty if it hasn't been played.</span>
            </div>
          )}
        </ActionForm>
      )}
    </>
  );
}
