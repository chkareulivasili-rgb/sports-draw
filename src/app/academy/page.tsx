import { redirect } from "next/navigation";
import { addCoach, assignCoach } from "@/actions/team";
import { requireStaff } from "@/lib/auth";
import { Academy, Membership, Team, User } from "@/lib/models";

export default async function AcademyPage() {
  const user = await requireStaff();
  if (user.role !== "admin") redirect("/dashboard");
  const [academy, members, teams] = await Promise.all([
    Academy.findById(user.academyId).lean(),
    Membership.find({ academyId: user.academyId }).lean(),
    Team.find({ academyId: user.academyId }).sort({ name: 1 }).lean(),
  ]);
  const users = await User.find({ _id: { $in: members.map((m) => m.userId) } }).lean();
  const coaches = members.map((m) => ({ ...m, user: users.find((u) => String(u._id) === String(m.userId)) }));

  return (
    <>
      <div className="page-head"><div><h1>{academy?.name}</h1><div className="muted">Coaches and team assignments</div></div></div>
      <div className="month-layout">
        <div className="card">
          <h2>Coaches</h2>
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Teams</th></tr></thead>
            <tbody>
              {coaches.map((c) => (
                <tr key={String(c._id)}>
                  <td><b>{c.user?.name}</b></td>
                  <td className="small">{c.user?.email}</td>
                  <td><span className="pill">{c.role}</span></td>
                  <td className="small">
                    {teams.filter((t) => t.coachIds.map(String).includes(String(c.userId))).map((t) => t.name).join(", ") || "—"}
                  </td>
                </tr>
              ))}
              {academy?.pendingCoachEmails.map((e) => (
                <tr key={e}><td className="muted">Invited</td><td className="small">{e}</td><td><span className="chip">pending sign-up</span></td><td /></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="side">
          <form action={addCoach} className="card stack">
            <h3>Add a coach</h3>
            <p className="muted small">If they don't have an account yet, they join your academy when they sign up with this email.</p>
            <input name="email" type="email" required placeholder="coach@example.com" />
            <button type="submit">Add coach</button>
          </form>
          <div className="card stack">
            <h3>Assign coach to team</h3>
            {teams.map((t) => (
              <form key={String(t._id)} action={assignCoach.bind(null, String(t._id))} className="row">
                <span style={{ flex: 1 }}><b>{t.name}</b></span>
                <select name="coachId" style={{ width: 150 }}>
                  {coaches.map((c) => <option key={String(c.userId)} value={String(c.userId)}>{c.user?.name}</option>)}
                </select>
                <button className="secondary sm" type="submit">Add</button>
              </form>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
