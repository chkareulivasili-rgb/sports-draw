"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { deletePractice, savePractice } from "@/actions/team";
import { slotMinutes } from "@/lib/dates";
import { DiagramView } from "./Diagram";
import type { Diagram } from "./diagram-types";
import { errText, toast, useUnsavedGuard } from "./forms";
import Icon from "./Icon";

type Block = { phase: string; drillId?: string; title: string; durationMin: number; notes: string };
type Props = {
  teamId: string;
  practiceId: string;
  canEdit: boolean;
  initial: {
    date: string; startTime: string; endTime: string; location: string; goals: string[];
    blocks: Block[]; attendance: { playerId: string; status: string }[];
  };
  drills: { id: string; title: string; diagram: Diagram }[];
  players: { id: string; name: string; side: string }[];
};

const PHASES = [
  { id: "warmup", label: "Warm-up" },
  { id: "main", label: "Main part" },
  { id: "cooldown", label: "Cool-down" },
];
const STATUSES = ["present", "late", "absent", "excused"];

export default function PracticeEditor({ teamId, practiceId, canEdit, initial, drills, players }: Props) {
  const [p, setP] = useState(initial);
  const [goals, setGoals] = useState(initial.goals.join("\n"));
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  useUnsavedGuard(canEdit && dirty);
  const drillById = new Map(drills.map((d) => [d.id, d]));
  const att = new Map(p.attendance.map((a) => [a.playerId, a.status]));

  const set = (patch: Partial<typeof p>) => { setP({ ...p, ...patch }); setDirty(true); };
  const setBlock = (i: number, patch: Partial<Block>) =>
    set({ blocks: p.blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  const move = (i: number, dir: -1 | 1) => {
    const b = [...p.blocks];
    const j = i + dir;
    if (j < 0 || j >= b.length) return;
    [b[i], b[j]] = [b[j], b[i]];
    set({ blocks: b });
  };
  const setAtt = (playerId: string, s: string) =>
    set({ attendance: [...p.attendance.filter((a) => a.playerId !== playerId), ...(s ? [{ playerId, status: s }] : [])] });
  const allPresent = () =>
    set({ attendance: [
      // Keep entries of players who have since left the team: their history stays.
      ...p.attendance.filter((a) => !players.some((pl) => pl.id === a.playerId)),
      ...players.map((pl) => ({ playerId: pl.id, status: att.get(pl.id) && att.get(pl.id) !== "present" ? att.get(pl.id)! : "present" })),
    ] });

  const total = p.blocks.reduce((s, b) => s + (Number(b.durationMin) || 0), 0);
  const slot = slotMinutes(p.startTime, p.endTime);
  const present = p.attendance.filter((a) => a.status === "present" || a.status === "late").length;

  const save = () =>
    start(async () => {
      try {
        const res = await savePractice(teamId, practiceId, { ...p, goals: goals.split("\n") });
        if ("error" in res) return toast(`Couldn't save: ${res.error}. Your changes are still here.`, "err");
        setDirty(false);
        toast("Practice saved");
      } catch (e) {
        toast(`Couldn't save: ${errText(e)}. Your changes are still here.`, "err");
      }
    });

  return (
    <fieldset disabled={!canEdit} className="plain">
      <legend className="sr-only">Practice details</legend>
      <div className="card section-gap">
        <div className="practice-meta four">
          <label className="fld"><span>Date</span><input type="date" value={p.date} onChange={(e) => set({ date: e.target.value })} /></label>
          <label className="fld"><span>Start</span><input type="time" value={p.startTime} onChange={(e) => set({ startTime: e.target.value })} /></label>
          <label className="fld"><span>End</span><input type="time" value={p.endTime} onChange={(e) => set({ endTime: e.target.value })} /></label>
          <label className="fld"><span>Location</span><input value={p.location} onChange={(e) => set({ location: e.target.value })} /></label>
          <label className="fld span4"><span>Session goals (one per line)</span>
            <textarea value={goals} onChange={(e) => { setGoals(e.target.value); setDirty(true); }} />
          </label>
        </div>
      </div>

      <div className="toolbar">
        <h2 className="flush">Drills</h2>
        <span className={`pill ${total > slot ? "over" : total < slot ? "under" : ""}`} title="Drill time vs. scheduled time">
          {total} of {slot} min planned{total > slot ? ` · ${total - slot} over` : total < slot ? ` · ${slot - total} free` : ""}
        </span>
        <span className="spacer" />
        {canEdit && (
          <button type="button" className="secondary" onClick={() => set({ blocks: [...p.blocks, { phase: "main", title: "", durationMin: 15, notes: "" }] })}>
            <Icon name="plus" size={16} /> Add drill
          </button>
        )}
      </div>

      {p.blocks.length === 0 && <div className="card empty">No drills yet. Add one and pick it from the academy drill library.</div>}
      {p.blocks.map((b, i) => {
        const drill = b.drillId ? drillById.get(b.drillId) : undefined;
        const label = b.title || `Drill ${i + 1}`;
        return (
          <div key={i} className={`drill phase-${b.phase}`}>
            <div className="drill-num" aria-hidden="true">{i + 1}</div>
            <div className="drill-fields">
              <label className="fld span3"><span>Title</span>
                <input className="title-input" value={b.title} placeholder="Name this drill" onChange={(e) => setBlock(i, { title: e.target.value })} />
              </label>
              <label className="fld"><span>Phase</span>
                <select value={b.phase} onChange={(e) => setBlock(i, { phase: e.target.value })}>
                  {PHASES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
              </label>
              <label className="fld"><span>Minutes</span>
                <input type="number" min={1} value={b.durationMin} onChange={(e) => setBlock(i, { durationMin: Number(e.target.value) })} />
              </label>
              <label className="fld"><span>Diagram from library</span>
                <select value={b.drillId ?? ""} onChange={(e) => {
                  const d = drillById.get(e.target.value);
                  setBlock(i, { drillId: e.target.value || undefined, title: b.title || (d?.title ?? "") });
                }}>
                  <option value="">None</option>
                  {drills.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                </select>
              </label>
              <label className="fld span3"><span>Coaching notes</span>
                <textarea value={b.notes} onChange={(e) => setBlock(i, { notes: e.target.value })} />
              </label>
              {canEdit && (
                <div className="row span3">
                  <button type="button" className="secondary sm icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${label} up`} title="Move up">
                    <Icon name="up" size={16} />
                  </button>
                  <button type="button" className="secondary sm icon-btn" onClick={() => move(i, 1)} disabled={i === p.blocks.length - 1} aria-label={`Move ${label} down`} title="Move down">
                    <Icon name="down" size={16} />
                  </button>
                  <span className="spacer" />
                  <button type="button" className="link-danger sm" onClick={() => set({ blocks: p.blocks.filter((_, j) => j !== i) })}>
                    Remove drill
                  </button>
                </div>
              )}
            </div>
            <div className="drill-diagram">
              {drill ? (
                <Link href={`/drills/${drill.id}`} title={`Open ${drill.title} on the drawing board`}>
                  <DiagramView diagram={drill.diagram} label={`Diagram: ${drill.title}`} />
                </Link>
              ) : (
                <div className="no-diagram">No diagram</div>
              )}
            </div>
          </div>
        );
      })}

      {canEdit && (
      <div className="card section">
        <div className="toolbar">
          <h2 className="flush">Attendance</h2>
          <span className="pill num">{present}/{players.length} present</span>
          <span className="spacer" />
          {canEdit && players.length > 0 && (
            <button type="button" className="secondary sm" onClick={allPresent}>
              <Icon name="check" size={16} /> Mark everyone present
            </button>
          )}
        </div>
        <p className="muted small">Mark everyone present, then change only the players who were late or missing.</p>
        <table className="table">
          <tbody>
            {players.map((pl) => (
              <tr key={pl.id}>
                <td>{pl.name} <span className={`tag ${pl.side}`}>{pl.side === "kids" ? "Kids" : "Adults"}</span></td>
                <td>
                  <div className="att" role="group" aria-label={`Attendance for ${pl.name}`}>
                    {STATUSES.map((s) => {
                      const on = att.get(pl.id) === s;
                      return (
                        <button type="button" key={s} aria-pressed={on} className={`sm att-${s} ${on ? "on" : ""}`} onClick={() => setAtt(pl.id, on ? "" : s)}>
                          {on && <Icon name="check" size={14} />} {s}
                        </button>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {canEdit && (
        <>
          <div className="savebar">
            <button type="button" onClick={save} disabled={pending || !dirty} aria-busy={pending}>{pending ? "Saving…" : "Save practice"}</button>
            <span className="muted small" aria-live="polite">{dirty ? "Unsaved changes" : "All changes saved"}</span>
          </div>
          <div className="danger-zone">
            <span className="muted small">Deleting removes this practice, its drills and attendance.</span>
            <button
              type="button"
              className="link-danger"
              onClick={() => { if (confirm("Delete this practice, its drills and its attendance? This can't be undone.")) start(() => deletePractice(teamId, practiceId)); }}
            >
              <Icon name="trash" size={16} /> Delete practice
            </button>
          </div>
        </>
      )}
    </fieldset>
  );
}
