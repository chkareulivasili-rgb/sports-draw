import Link from "next/link";
import { createTournament } from "@/actions/tournament";
import { SubmitButton } from "@/components/forms";
import Icon from "@/components/Icon";
import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { Academy, Team, Tournament } from "@/lib/models";
import { viewerTeamIds } from "@/lib/access";

export default async function TournamentsPage() {
  const user = await requireUser();
  await dbConnect();
  // Visible: organized by my academy, or including one of my academy's (or my linked) teams.
  const myTeams = user.academyId
    ? (await Team.find({ academyId: user.academyId }, { _id: 1 }).lean()).map((t) => String(t._id))
    : [...(await viewerTeamIds(user.id))];
  const list = await Tournament.find({
    $or: [...(user.academyId ? [{ organizerAcademyId: user.academyId }] : []), { teamIds: { $in: myTeams } }],
  }).sort({ startDate: -1 }).lean();
  const academies = new Map(
    (await Academy.find({ _id: { $in: list.map((t) => t.organizerAcademyId) } }).lean()).map((a) => [String(a._id), a.name]),
  );

  return (
    <>
      <div className="page-head"><div><h1>Tournaments</h1><div className="muted">Group draws, round-robin fixtures and standings.</div></div></div>
      <div className="teams">
        {list.map((t) => (
          <Link key={String(t._id)} href={`/tournaments/${t._id}`} className="team-card" style={{ ["--team" as string]: t.status === "draft" ? "#6b7280" : "#b7791f" }}>
            <div className="team-badge" aria-hidden="true"><Icon name="trophy" size={22} /></div>
            <div>
              <h2 className="card-title">{t.name}</h2>
              <div className="muted small">{academies.get(String(t.organizerAcademyId))}</div>
              <div className="muted small num">{t.startDate ? new Date(t.startDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "No date"}</div>
            </div>
            <div className="team-stats">
              <span className="chip">{t.teamIds.length} teams</span>
              <span className={`tag status-${t.status}`}>{t.status === "draft" ? "Draft" : t.status === "drawn" ? "Drawn" : "Finished"}</span>
            </div>
          </Link>
        ))}
      </div>
      {list.length === 0 && <div className="card empty">No tournaments yet.</div>}
      {user.academyId && (
        <form action={createTournament} className="card grid4 section">
          <h2 className="span-all">New tournament</h2>
          <label className="fld"><span>Name</span><input name="name" required placeholder="Summer Cup" /></label>
          <label className="fld"><span>Sport</span><input name="sport" placeholder="Football" /></label>
          <label className="fld"><span>Start date</span><input name="startDate" type="date" /></label>
          <label className="fld"><span>Groups</span><input name="groupCount" type="number" min={1} defaultValue={2} /></label>
          <div className="end"><SubmitButton pending="Creating…">Create tournament</SubmitButton></div>
        </form>
      )}
    </>
  );
}
