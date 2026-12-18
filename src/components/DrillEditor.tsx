"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteDrill, saveDrill } from "@/actions/drill";
import { Defs, Element, Field, describe } from "./Diagram";
import type { Background, Diagram, El } from "./diagram-types";
import { FIELD_GROUPS } from "./fields";
import { H, W } from "./diagram-types";
import { errText, toast, useUnsavedGuard } from "./forms";
import Icon from "./Icon";

type Tool = "select" | "playerA" | "playerB" | "cone" | "ball" | "goal" | "run" | "pass" | "dribble" | "line" | "free" | "text" | "erase";

// key = keyboard shortcut; hint = what to do with the tool.
const TOOLS: { id: Tool; label: string; key: string; hint: string }[] = [
  { id: "select", label: "Move", key: "V", hint: "Drag items to move them. Arrow keys nudge, Delete removes the selected item." },
  { id: "playerA", label: "Team A", key: "1", hint: "Click the field to place a red player. Numbers count up automatically." },
  { id: "playerB", label: "Team B", key: "2", hint: "Click the field to place a blue player." },
  { id: "cone", label: "Cone", key: "3", hint: "Click to place a cone." },
  { id: "ball", label: "Ball", key: "4", hint: "Click to place a ball." },
  { id: "goal", label: "Goal", key: "5", hint: "Click to place a goal." },
  { id: "run", label: "Run", key: "6", hint: "Drag from start to end to draw a dashed run." },
  { id: "pass", label: "Pass", key: "7", hint: "Drag from passer to receiver to draw a pass." },
  { id: "dribble", label: "Dribble", key: "8", hint: "Drag to draw a wavy dribble path." },
  { id: "line", label: "Line", key: "9", hint: "Drag to draw a straight line (ladders, zones)." },
  { id: "free", label: "Draw", key: "0", hint: "Hold and drag to draw freehand." },
  { id: "text", label: "Text", key: "T", hint: "Click where the label goes, then type it." },
  { id: "erase", label: "Erase", key: "E", hint: "Click an item to remove it." },
];

let counter = 0;
const newId = () => `n${Date.now().toString(36)}${counter++}`;

function moveEl(el: El, ox: number, oy: number): El {
  if (el.type === "arrow" || el.type === "line") return { ...el, x: el.x + ox, y: el.y + oy, x2: el.x2 + ox, y2: el.y2 + oy };
  if (el.type === "free") return { ...el, x: el.x + ox, y: el.y + oy, points: el.points.map(([px, py]) => [px + ox, py + oy] as [number, number]) };
  return { ...el, x: el.x + ox, y: el.y + oy };
}

export default function DrillEditor(props: {
  id: string; title: string; description: string; tags: string[]; diagram: Diagram; canEdit: boolean;
  /** Field ids for the user's sports; null shows every field. */
  fields?: string[] | null;
}) {
  const [title, setTitle] = useState(props.title);
  const [description, setDescription] = useState(props.description);
  const [tags, setTags] = useState(props.tags.join(", "));
  const [diagram, setDiagram] = useState<Diagram>(props.diagram);
  const [history, setHistory] = useState<Diagram[]>([]);
  const [future, setFuture] = useState<Diagram[]>([]);
  const [tool, setTool] = useState<Tool>("select");
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<El | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  // Continue numbering after the players already on the board, per team.
  const nextLabel = useRef(Object.fromEntries((["A", "B"] as const).map((t) => [t, 1 + Math.max(0, ...props.diagram.elements
    .map((e) => (e.type === "player" && e.team === t ? Number(e.label) || 0 : 0)))])) as { A: number; B: number });
  useUnsavedGuard(props.canEdit && dirty);

  const commit = (next: Diagram) => {
    setHistory((h) => [...h.slice(-50), diagram]);
    setFuture([]);
    setDiagram(next);
    setDirty(true);
  };
  const undo = () => {
    const prev = history.at(-1);
    if (!prev) return;
    setFuture((f) => [diagram, ...f]);
    setHistory((h) => h.slice(0, -1));
    setDiagram(prev);
    setDirty(true);
  };
  const redo = () => {
    const [nxt, ...rest] = future;
    if (!nxt) return;
    setHistory((h) => [...h, diagram]);
    setFuture(rest);
    setDiagram(nxt);
    setDirty(true);
  };

  const save = () =>
    start(async () => {
      try {
        await saveDrill(props.id, { title, description, tags: tags.split(","), diagram });
        setDirty(false);
        toast("Drill saved");
      } catch (err) {
        toast(`Couldn't save: ${errText(err)}. Your drawing is still here.`, "err");
      }
    });

  // Keyboard: tool keys, Ctrl+Z / Ctrl+Y / Ctrl+S, Delete, arrow nudge. Ignored while typing in a field.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (!props.canEdit) return;
    const typing = (e.target as HTMLElement).closest("input, textarea, select");
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); save(); return; }
    if (typing) return;
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
    if (mod) return;
    if ((e.key === "Delete" || e.key === "Backspace") && selected) {
      e.preventDefault();
      commit({ ...diagram, elements: diagram.elements.filter((el) => el.id !== selected) });
      setSelected(null);
      return;
    }
    const nudge = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (nudge && selected) {
      e.preventDefault();
      const step = e.shiftKey ? 20 : 5;
      commit({ ...diagram, elements: diagram.elements.map((el) => (el.id === selected ? moveEl(el, nudge[0] * step, nudge[1] * step) : el)) });
      return;
    }
    if (e.key === "Escape") { setSelected(null); setTool("select"); return; }
    const t = TOOLS.find((x) => x.key.toLowerCase() === e.key.toLowerCase());
    if (t) setTool(t.id);
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const pt = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: Math.round(((e.clientX - r.left) / r.width) * W), y: Math.round(((e.clientY - r.top) / r.height) * H) };
  };

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!props.canEdit) return;
    const { x, y } = pt(e);
    const hitId = (e.target as SVGElement).closest("[data-id]")?.getAttribute("data-id") ?? null;
    if (tool === "select" || tool === "erase") {
      if (!hitId) return setSelected(null);
      if (tool === "erase") {
        commit({ ...diagram, elements: diagram.elements.filter((el) => el.id !== hitId) });
        return;
      }
      const el = diagram.elements.find((x) => x.id === hitId)!;
      setSelected(hitId);
      drag.current = { id: hitId, dx: x - el.x, dy: y - el.y, moved: false };
      setHistory((h) => [...h.slice(-50), diagram]);
      svgRef.current?.setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "playerA" || tool === "playerB") {
      const team = tool === "playerA" ? "A" : "B";
      const label = String(nextLabel.current[team]++);
      commit({ ...diagram, elements: [...diagram.elements, { id: newId(), type: "player", team, label, x, y }] });
    } else if (tool === "cone" || tool === "ball" || tool === "goal") {
      commit({ ...diagram, elements: [...diagram.elements, { id: newId(), type: tool, x, y }] });
    } else if (tool === "text") {
      const text = window.prompt("Label text");
      if (text) commit({ ...diagram, elements: [...diagram.elements, { id: newId(), type: "text", x, y, text }] });
    } else if (tool === "free") {
      setDraft({ id: newId(), type: "free", x, y, points: [[x, y]] });
      svgRef.current?.setPointerCapture(e.pointerId);
    } else if (tool === "line") {
      setDraft({ id: newId(), type: "line", x, y, x2: x, y2: y });
      svgRef.current?.setPointerCapture(e.pointerId);
    } else {
      setDraft({ id: newId(), type: "arrow", style: tool, x, y, x2: x, y2: y });
      svgRef.current?.setPointerCapture(e.pointerId);
    }
  };

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const { x, y } = pt(e);
    if (drag.current) {
      const { id, dx, dy } = drag.current;
      drag.current.moved = true;
      setDiagram((d) => ({
        ...d,
        elements: d.elements.map((el) => (el.id === id ? moveEl(el, x - dx - el.x, y - dy - el.y) : el)),
      }));
      return;
    }
    if (!draft) return;
    if (draft.type === "free") setDraft({ ...draft, points: [...draft.points, [x, y]] });
    else if (draft.type === "arrow" || draft.type === "line") setDraft({ ...draft, x2: x, y2: y });
  };

  const onUp = () => {
    if (drag.current) {
      if (!drag.current.moved) setHistory((h) => h.slice(0, -1));
      else setDirty(true);
      drag.current = null;
      setFuture([]);
    }
    if (draft) {
      const tiny = (draft.type === "arrow" || draft.type === "line") && Math.hypot(draft.x2 - draft.x, draft.y2 - draft.y) < 15;
      if (!tiny) commit({ ...diagram, elements: [...diagram.elements, draft] });
      setDraft(null);
    }
  };

  const current = TOOLS.find((t) => t.id === tool)!;
  const meta = (fn: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => { fn(e.target.value); setDirty(true); };

  return (
    <div className="drill-editor">
      <div className="card drill-meta">
        <label className="fld"><span>Title</span><input value={title} disabled={!props.canEdit} onChange={meta(setTitle)} /></label>
        <label className="fld grow"><span>Description</span><input value={description} disabled={!props.canEdit} onChange={meta(setDescription)} /></label>
        <label className="fld"><span>Tags (comma separated)</span><input value={tags} disabled={!props.canEdit} onChange={meta(setTags)} /></label>
      </div>

      <div className="board inline-board">
        {props.canEdit && (
          <div className="board-bar">
            <div className="tools" role="toolbar" aria-label="Drawing tools">
              {TOOLS.map((t) => (
                <button key={t.id} type="button" className={`tool ${tool === t.id ? "on" : ""}`} aria-pressed={tool === t.id}
                  onClick={() => setTool(t.id)} title={`${t.label} (${t.key})`}>
                  {t.label} <kbd>{t.key}</kbd>
                </button>
              ))}
            </div>
            <div className="board-actions">
              <label className="sr-only" htmlFor="bg">Field or court</label>
              <select id="bg" value={diagram.background} onChange={(e) => commit({ ...diagram, background: e.target.value as Background })}>
                {FIELD_GROUPS.map((g) => ({ ...g, fields: g.fields.filter((f) => !props.fields || props.fields.includes(f.id) || f.id === diagram.background) }))
                  .filter((g) => g.fields.length).map((g) => (
                  <optgroup key={g.sport} label={g.sport}>
                    {g.fields.map((f) => <option key={f.id} value={f.id}>{g.fields.length > 1 || f.id === "blank" ? f.label : `${g.sport} ${f.label.toLowerCase()}`}</option>)}
                  </optgroup>
                ))}
              </select>
              <button type="button" className="secondary sm" onClick={undo} disabled={!history.length} title="Undo (Ctrl+Z)">Undo</button>
              <button type="button" className="secondary sm" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Y)">Redo</button>
              <button type="button" className="secondary sm" onClick={() => { if (confirm("Clear everything from the field?")) commit({ ...diagram, elements: [] }); }}>Clear</button>
              <button type="button" onClick={save} disabled={pending || !dirty} aria-busy={pending} title="Save (Ctrl+S)">
                {pending ? "Saving…" : dirty ? "Save drill" : "Saved"}
              </button>
            </div>
            <p className="tool-hint" aria-live="polite"><b>{current.label}:</b> {current.hint}</p>
          </div>
        )}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="board-svg"
          role="img"
          aria-label={`Drill diagram: ${describe(diagram)}`}
          style={{ cursor: tool === "select" ? "default" : tool === "erase" ? "not-allowed" : "crosshair" }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
        >
          <Defs />
          <Field bg={diagram.background} />
          {diagram.elements.map((el) => (
            <g key={el.id} data-id={el.id} style={{ cursor: tool === "select" ? "move" : undefined }}>
              <Element el={el} selected={el.id === selected} />
            </g>
          ))}
          {draft && <Element el={draft} />}
        </svg>
      </div>

      {props.canEdit && (
        <div className="danger-zone">
          <span className="muted small">Deleting removes the drill from the library. Practices that use it keep their text but lose the diagram.</span>
          <button type="button" className="link-danger" onClick={() => { if (confirm("Delete this drill from the academy library? This can't be undone.")) start(() => deleteDrill(props.id)); }}>
            <Icon name="trash" size={16} /> Delete drill
          </button>
        </div>
      )}
    </div>
  );
}
