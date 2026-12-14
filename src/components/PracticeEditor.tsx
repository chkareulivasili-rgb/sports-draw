"use client";
import { useState, useTransition } from "react";
import { deletePractice, savePractice } from "@/actions/team";
import { DiagramView } from "./Diagram";
import type { Diagram } from "./diagram-types";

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
  { id: "warmup", label: "Warm-up", c: "#f59f00" },
  { id: "main", label: "Main part", c: "#2f9e44" },
  { id: "cooldown", label: "Cool-down", c: "#1c7ed6" },
];
const STATUSES = ["present", "late", "absent", "excused"];

export default function PracticeEditor({ teamId, practiceId, canEdit, initial, drills, players }: Props) {
  const [p, setP] = useState(initial);
  const [goals, setGoals] = useState(initial.goals.join("\n"));
  const [status, setStatus] = useState("");
  const [pending, start] = useTransition();
  const drillById = new Map(drills.map((d) => [d.id, d]));
  const att = new Map(p.attendance.map((a) => [a.playerId, a.status]));

  const set = (patch: Partial<typeof p>) => { setP({ ...p, ...patch }); setStatus("Unsaved changes"); };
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
    set({ attendance: [...p.attendance.filter((a) => a.playerId !== playerId), { playerId, status: s }] });

  const total = p.blocks.reduce((s, b) => s + (Number(b.durationMin) || 0), 0);
  const present = p.attendance.filter((a) => a.status === "present" || a.status === "late").length;

  const save = () =>
    start(async () => {
      try {
        await savePractice(teamId, practiceId, { ...p, goals: goals.split("\n") });
        setStatus("Saved ✓");
      } catch (e) {
        setStatus("Could not save: " + (e as Error).message);
      }
    });

  return (
    <fieldset disabled={!canEdit} className="plain">
      <div className="card" style={{ marginBottom: "1rem" }}>
        <div className="practice-meta four">
          <label className="fld"><span>Date</span><input type="date" value={p.date} onChange={(e) => set({ date: e.target.value })} /></label>
          <label className="fld"><span>Start</span><input type="time" value={p.startTime} onChange={(e) => set({ startTime: e.target.value })} /></label>
          <label className="fld"><span>End</span><input type="time" value={p.endTime} onChange={(e) => set({ endTime: e.target.value })} /></label>
          <label className="fld"><span>Location</span><input value={p.location} onChange={(e) => set({ location: e.target.value })} /></label>
          <label className="fld span4"><span>Session goals (one per line)</span>
            <textarea value={goals} onChange={(e) => { setGoals(e.target.value); setStatus("Unsaved changes"); }} />
          </label>
        </div>
      </div>

      <div className="toolbar">
        <h2 style={{ margin: 0 }}>Drills</h2>
        <span className="pill">{total} min total</span>
        <span className="spacer" />
        {canEdit && (
          <button type="button" className="secondary" onClick={() => set({ blocks: [...p.blocks, { phase: "main", title: "", durationMin: 15, notes: "" }] })}>
            + Add drill
          </button>
        )}
      </div>

      {p.blocks.length === 0 && <div className="card empty">No drills yet. Add one from the academy drill library.</div>}
      {p.blocks.map((b, i) => {
        const phase = PHASES.find((x) => x.id === b.phase) ?? PHASES[1];
        const drill = b.drillId ? drillById.get(b.drillId) : undefined;
        return (
          <div key={i} className="drill" style={{ borderLeft: `5px solid ${phase.c}` }}>
            <div className="drill-num" style={{ background: phase.c }}>{i + 1}</div>
            <div className="drill-fields">
              <label className="fld"><span>From drill library</span>
                <select value={b.drillId ?? ""} onChange={(e) => {
                  const d = drillById.get(e.target.value);
                  setBlock(i, { drillId: e.target.value || undefined, title: d ? d.title : b.title });
                }}>
                  <option value="">— Custom (no diagram) —</option>
                  {drills.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                </select>
              </label>
              <label className="fld"><span>Minutes</span>
                <input type="number" min={1} value={b.durationMin} onChange={(e) => setBlock(i, { durationMin: Number(e.target.value) })} />
              </label>
              <label className="fld"><span>Phase</span>
                <select value={b.phase} onChange={(e) => setBlock(i, { phase: e.target.value })}>
                  {PHASES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                </select>
              </label>
              <label className="fld span3"><span>Title</span>
                <input value={b.title} onChange={(e) => setBlock(i, { title: e.target.value })} />
              </label>
              <label className="fld span3"><span>Coaching notes</span>
                <textarea value={b.notes} onChange={(e) => setBlock(i, { notes: e.target.value })} />
              </label>
              {canEdit && (
                <div className="row span3">
                  <button type="button" className="secondary sm" onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="secondary sm" onClick={() => move(i, 1)}>↓</button>
                  <button type="button" className="danger sm" onClick={() => set({ blocks: p.blocks.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              )}
            </div>
            <div className="drill-diagram">
              {drill ? (
                <a href={`/drills/${drill.id}`} title="Open in drawing board"><DiagramView diagram={drill.diagram} /></a>
              ) : (
                <div className="no-diagram">No diagram</div>
              )}
            </div>
          </div>
        );
      })}

      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>Attendance</h2>
          <span className="pill">{present}/{players.length} present</span>
        </div>
        <table className="table">
          <tbody>
            {players.map((pl) => (
              <tr key={pl.id}>
                <td>{pl.name} <span className={`tag ${pl.side}`}>{pl.side === "kids" ? "Kids" : "Adults"}</span></td>
                <td className="att">
                  {STATUSES.map((s) => (
                    <button type="button" key={s} className={`sm att-${s} ${att.get(pl.id) === s ? "on" : ""}`} onClick={() => setAtt(pl.id, att.get(pl.id) === s ? "" : s)}>
                      {s}
                    </button>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canEdit && (
        <div className="savebar">
          <button type="button" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save practice"}</button>
          <span className="muted small">{status}</span>
          <span className="spacer" />
          <button type="button" className="danger" onClick={() => { if (confirm("Delete this practice?")) start(() => deletePractice(teamId, practiceId)); }}>
            Delete practice
          </button>
        </div>
      )}
    </fieldset>
  );
}
