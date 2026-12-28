import { redirect } from "next/navigation";
import { addCoach, assignCoach, unassignCoach } from "@/actions/team";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import Icon from "@/components/Icon";
import Avatar from "@/components/Avatar";
import PhotoPicker from "@/components/PhotoPicker";
import { photosOn } from "@/lib/cloudinary";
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
  const nameOf = new Map(users.map((u) => [String(u._id), u.name]));
  const coaches = members.map((m) => ({ ...m, user: users.find((u) => String(u._id) === String(m.userId)) }));

  return (
    <>
      <div className="page-head">
        <div className="row">
          <Avatar photo={academy?.photo} name={academy?.name ?? ""} logo />
          <div><h1>{academy?.name}</h1><div className="muted">Coaches and who coaches which team</div></div>
        </div>
        {photosOn() && <PhotoPicker kind="academy" has={!!academy?.photo} of={academy?.name ?? "the academy"} noun="logo" />}
      </div>

      <div className="card table-wrap">
        <h2>Teams and coaches</h2>
        <table className="table">
          <thead><tr><th>Team</th><th>Coaches</th><th>Add coach</th></tr></thead>
          <tbody>
            {teams.map((t) => {
              const assigned = t.coachIds.map(String);
              const free = coaches.filter((c) => !assigned.includes(String(c.userId)));
              return (
                <tr key={String(t._id)}>
                  <td><span className="team-dot" style={{ background: t.color }} /> <b>{t.name}</b></td>
                  <td>
                    <div className="row">
                      {assigned.length === 0 && <span className="muted small">No coach yet</span>}
                      {assigned.map((cid) => (
                        <form key={cid} action={unassignCoach.bind(null, String(t._id), cid)} className="coach-chip">
                          {nameOf.get(cid) ?? "Unknown"}
                          <ConfirmButton className="chip-x" message={`Remove ${nameOf.get(cid)} as coach of ${t.name}?`}>
                            <Icon name="x" size={12} /><span className="sr-only">Remove {nameOf.get(cid)}</span>
                          </ConfirmButton>
                        </form>
                      ))}
                    </div>
                  </td>
                  <td>
                    {free.length > 0 ? (
                      <ActionForm action={assignCoach.bind(null, String(t._id))} success="Coach assigned" className="row nowrap">
                        <label className="sr-only" htmlFor={`coach-${t._id}`}>Coach for {t.name}</label>
                        <select id={`coach-${t._id}`} name="coachId" defaultValue="" required>
                          <option value="" disabled>Choose…</option>
                          {free.map((c) => <option key={String(c.userId)} value={String(c.userId)}>{c.user?.name}</option>)}
                        </select>
                        <SubmitButton className="secondary sm" pending="Adding…">Add</SubmitButton>
                      </ActionForm>
                    ) : <span className="muted small">All coaches assigned</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="month-layout section">
        <div className="card table-wrap">
          <h2>Coaches</h2>
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
            <tbody>
              {coaches.map((c) => (
                <tr key={String(c._id)}>
                  <td><span className="row nowrap"><Avatar photo={c.user?.photo} name={c.user?.name ?? ""} sm /> <b>{c.user?.name}</b></span></td>
                  <td className="small">{c.user?.email}</td>
                  <td><span className="pill">{c.role}</span></td>
                </tr>
              ))}
              {academy?.pendingCoachEmails.map((e) => (
                <tr key={e}><td className="muted">Invited</td><td className="small">{e}</td><td><span className="chip">Waiting for sign-up</span></td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <ActionForm action={addCoach} success="Coach added" resetOnSuccess className="card stack">
          <h2>Add a coach</h2>
          <p className="muted small">If they don't have an account yet, they join your academy when they sign up with this email.</p>
          <label className="sr-only" htmlFor="coach-email">Coach email</label>
          <input id="coach-email" name="email" type="email" required placeholder="coach@example.com" />
          <SubmitButton pending="Adding…">Add coach</SubmitButton>
        </ActionForm>
      </div>
    </>
  );
}
