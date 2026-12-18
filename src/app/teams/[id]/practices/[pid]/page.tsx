import Link from "next/link";
import { notFound } from "next/navigation";
import { isValidObjectId } from "mongoose";
import { duplicatePractice } from "@/actions/team";
import { PrintButton, SubmitButton } from "@/components/forms";
import Icon from "@/components/Icon";
import PracticeEditor from "@/components/PracticeEditor";
import type { Diagram } from "@/components/diagram-types";
import { getTeamAccess } from "@/lib/access";
import { sideFor, teamTheme } from "@/lib/age";
import { fmtDate, ymd } from "@/lib/dates";
import { Drill, Player, Practice, Ride, Rsvp } from "@/lib/models";
import FamilyPanel from "@/components/FamilyPanel";
import { practiceEvent } from "@/lib/events";

export default async function PracticePage({ params }: { params: Promise<{ id: string; pid: string }> }) {
  const { id, pid } = await params;
  const { user, team, canEdit } = await getTeamAccess(id);
  if (!isValidObjectId(pid)) notFound();
  const practice = await Practice.findOne({ _id: pid, teamId: id }).lean();
  if (!practice) notFound();
  const [players, drills] = await Promise.all([
    Player.find({ teamIds: id }).sort({ lastName: 1 }).lean(),
    // Parents and players only get the drills this practice uses, not the academy library.
    Drill.find(canEdit ? { academyId: team.academyId } : { _id: { $in: practice.blocks.map((b) => b.drillId).filter(Boolean) } }).sort({ title: 1 }).lean(),
  ]);
  const theme = teamTheme(players.map((p) => p.birthDate));
  const [rsvps, rides] = await Promise.all([Rsvp.find({ event: practiceEvent(pid) }).lean(), Ride.find({ event: practiceEvent(pid) }).lean()]);
  const kids = players.filter((p) => String(p.userId) === user.id || p.parentUserIds.map(String).includes(user.id));
  const reply = (p: (typeof players)[number]) => rsvps.find((r) => String(r.playerId) === String(p._id))?.status;
  const names = (st?: string) => players.filter((p) => reply(p) === st).map((p) => `${p.firstName} ${p.lastName[0]}.`);

  return (
    <div className={`theme-${theme}`}>
      <div className="page-head">
        <div>
          <div className="crumbs">
            <Link href="/dashboard">Teams</Link> / <Link href={`/teams/${id}?tab=practices`}>{team.name}</Link> / Practice
          </div>
          <h1>Practice · {fmtDate(practice.date)}</h1>
        </div>
        <div className="row no-print">
          {canEdit && (
            <form action={duplicatePractice.bind(null, id, pid)}>
              <SubmitButton className="secondary" pending="Copying…"><Icon name="copy" size={16} /> Copy to next week</SubmitButton>
            </form>
          )}
          <PrintButton />
        </div>
      </div>
      <FamilyPanel
        event={practiceEvent(pid)}
        location={practice.location}
        kids={kids.map((k) => ({ id: String(k._id), name: k.firstName }))}
        rsvps={rsvps.map((r) => ({ playerId: String(r.playerId), status: r.status }))}
        rides={rides.map((r) => ({
          id: String(r._id), kind: r.kind, mine: String(r.userId) === user.id, userName: r.userName ?? "", from: r.from, contact: r.contact, seats: r.seats,
          riders: r.riders.map((x) => ({ playerId: String(x.playerId), name: x.name ?? "" })),
        }))}
        coach={canEdit ? { going: names("yes"), out: names("no"), noReply: names(undefined) } : undefined}
      />
      <PracticeEditor
        teamId={id}
        practiceId={pid}
        canEdit={canEdit}
        initial={{
          date: ymd(new Date(practice.date)),
          startTime: practice.startTime,
          endTime: practice.endTime,
          location: practice.location,
          goals: practice.goals,
          blocks: practice.blocks.map((b) => ({
            phase: b.phase, drillId: b.drillId ? String(b.drillId) : undefined, title: b.title,
            durationMin: b.durationMin, notes: b.notes,
          })),
          attendance: canEdit ? practice.attendance.map((a) => ({ playerId: String(a.playerId), status: a.status ?? "" })) : [],
        }}
        drills={drills.map((d) => ({ id: String(d._id), title: d.title, diagram: d.diagram as unknown as Diagram }))}
        // Parents and players don't see the roster (other children's names) or attendance.
        players={canEdit ? players.map((p) => ({ id: String(p._id), name: `${p.firstName} ${p.lastName}`, side: sideFor(p.birthDate) })) : []}
      />
    </div>
  );
}
