"use client";
import { useRef, useState, useTransition } from "react";
import { deleteDrill, saveDrill } from "@/actions/drill";
import { Defs, Element, Field } from "./Diagram";
import type { Background, Diagram, El } from "./diagram-types";
import { H, W } from "./diagram-types";

type Tool = "select" | "playerA" | "playerB" | "cone" | "ball" | "goal" | "run" | "pass" | "dribble" | "line" | "free" | "text" | "erase";

const TOOLS: { id: Tool; label: string }[] = [
  { id: "select", label: "↖ Move" },
  { id: "playerA", label: "🔴 Player A" },
  { id: "playerB", label: "🔵 Player B" },
  { id: "cone", label: "🔺 Cone" },
  { id: "ball", label: "⚽ Ball" },
  { id: "goal", label: "🥅 Goal" },
  { id: "run", label: "⇢ Run" },
  { id: "pass", label: "→ Pass" },
  { id: "dribble", label: "〰 Dribble" },
  { id: "line", label: "／ Line" },
  { id: "free", label: "✎ Draw" },
  { id: "text", label: "T Text" },
  { id: "erase", label: "✕ Erase" },
];

let counter = 0;
const newId = () => `n${Date.now().toString(36)}${counter++}`;

export default function DrillEditor(props: {
  id: string; title: string; description: string; tags: string[]; diagram: Diagram; canEdit: boolean;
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
  const [status, setStatus] = useState("");
  const [pending, start] = useTransition();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const nextLabel = useRef({ A: 1, B: 1 });

  const commit = (next: Diagram) => {
    setHistory((h) => [...h.slice(-50), diagram]);
    setFuture([]);
    setDiagram(next);
    setStatus("Unsaved changes");
  };
  const undo = () => {
    const prev = history.at(-1);
    if (!prev) return;
    setFuture((f) => [diagram, ...f]);
    setHistory((h) => h.slice(0, -1));
    setDiagram(prev);
  };
  const redo = () => {
    const [nxt, ...rest] = future;
    if (!nxt) return;
    setHistory((h) => [...h, diagram]);
    setFuture(rest);
    setDiagram(nxt);
  };

  const pt = (e: React.PointerEvent) => {
    const svg = svgRef.current!;
    const r = svg.getBoundingClientRect();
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
      const text = window.prompt("Text");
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
        elements: d.elements.map((el) => {
          if (el.id !== id) return el;
          const nx = x - dx, ny = y - dy, ox = nx - el.x, oy = ny - el.y;
          if (el.type === "arrow" || el.type === "line") return { ...el, x: nx, y: ny, x2: el.x2 + ox, y2: el.y2 + oy };
          if (el.type === "free") return { ...el, x: nx, y: ny, points: el.points.map(([px, py]) => [px + ox, py + oy] as [number, number]) };
          return { ...el, x: nx, y: ny };
        }),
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
      else setStatus("Unsaved changes");
      drag.current = null;
      setFuture([]);
    }
    if (draft) {
      const tiny = (draft.type === "arrow" || draft.type === "line") && Math.hypot(draft.x2 - draft.x, draft.y2 - draft.y) < 15;
      if (!tiny) commit({ ...diagram, elements: [...diagram.elements, draft] });
      setDraft(null);
    }
  };

  const save = () =>
    start(async () => {
      try {
        await saveDrill(props.id, { title, description, tags: tags.split(","), diagram });
        setStatus("Saved ✓");
      } catch (err) {
        setStatus("Could not save: " + (err as Error).message);
      }
    });

  return (
    <div className="drill-editor">
      <div className="card" style={{ marginBottom: "1rem" }}>
        <div className="grid2">
          <label className="fld span2"><span>Title</span>
            <input value={title} disabled={!props.canEdit} onChange={(e) => { setTitle(e.target.value); setStatus("Unsaved changes"); }} />
          </label>
          <label className="fld"><span>Description</span>
            <textarea value={description} disabled={!props.canEdit} onChange={(e) => { setDescription(e.target.value); setStatus("Unsaved changes"); }} />
          </label>
          <label className="fld"><span>Tags (comma separated)</span>
            <input value={tags} disabled={!props.canEdit} onChange={(e) => { setTags(e.target.value); setStatus("Unsaved changes"); }} />
          </label>
        </div>
      </div>

      <div className="board inline-board">
        {props.canEdit && (
          <div className="board-bar">
            {TOOLS.map((t) => (
              <button key={t.id} type="button" className={`tool ${tool === t.id ? "on" : ""}`} onClick={() => setTool(t.id)}>{t.label}</button>
            ))}
            <span className="sep" />
            <select value={diagram.background} onChange={(e) => commit({ ...diagram, background: e.target.value as Background })} aria-label="Field background">
              <option value="full">Full pitch</option>
              <option value="half">Half pitch</option>
              <option value="court">Court</option>
              <option value="blank">Blank</option>
            </select>
            <button type="button" className="tool" onClick={undo} disabled={!history.length}>↶ Undo</button>
            <button type="button" className="tool" onClick={redo} disabled={!future.length}>↷ Redo</button>
            <button type="button" className="tool" onClick={() => commit({ ...diagram, elements: [] })}>Clear</button>
          </div>
        )}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="board-svg"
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
        {props.canEdit && (
          <div className="board-foot">
            <button type="button" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save drill"}</button>
            <span className="muted small">{status}</span>
            <span className="spacer" />
            <button
              type="button"
              className="danger"
              onClick={() => { if (confirm("Delete this drill?")) start(() => deleteDrill(props.id)); }}
            >Delete</button>
          </div>
        )}
      </div>
    </div>
  );
}
