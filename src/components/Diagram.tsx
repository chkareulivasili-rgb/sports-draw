import type { Background, Diagram, El } from "./diagram-types";
import { H, W } from "./diagram-types";

export const TEAM_COLORS = { A: "#e03131", B: "#1c7ed6" } as const;

function Field({ bg }: { bg: Background }) {
  const line = { stroke: "rgba(255,255,255,.85)", strokeWidth: 3, fill: "none" };
  if (bg === "blank") return <rect width={W} height={H} fill="#3f8f4a" />;
  if (bg === "court")
    return (
      <g>
        <rect width={W} height={H} fill="#c98b52" />
        <rect x={40} y={40} width={W - 80} height={H - 80} {...line} />
        <line x1={W / 2} y1={40} x2={W / 2} y2={H - 40} {...line} />
        <circle cx={W / 2} cy={H / 2} r={70} {...line} />
        <path d={`M40 ${H / 2 - 150} A150 150 0 0 1 40 ${H / 2 + 150}`} {...line} transform={`translate(0,0)`} />
        <path d={`M${W - 40} ${H / 2 - 150} A150 150 0 0 0 ${W - 40} ${H / 2 + 150}`} {...line} />
      </g>
    );
  const stripes = Array.from({ length: 10 }, (_, i) => (
    <rect key={i} x={i * 100} width={100} height={H} fill={i % 2 ? "#3f8f4a" : "#46994f"} />
  ));
  if (bg === "half")
    return (
      <g>
        {stripes}
        <rect x={40} y={20} width={W - 80} height={H - 20} {...line} />
        <rect x={W / 2 - 220} y={20} width={440} height={170} {...line} />
        <rect x={W / 2 - 100} y={20} width={200} height={60} {...line} />
        <circle cx={W / 2} cy={140} r={4} fill="#fff" />
        <path d={`M${W / 2 - 90} 190 A110 110 0 0 0 ${W / 2 + 90} 190`} {...line} />
        <path d={`M${W / 2 - 110} ${H} A110 110 0 0 1 ${W / 2 + 110} ${H}`} {...line} />
      </g>
    );
  return (
    <g>
      {stripes}
      <rect x={30} y={30} width={W - 60} height={H - 60} {...line} />
      <line x1={W / 2} y1={30} x2={W / 2} y2={H - 30} {...line} />
      <circle cx={W / 2} cy={H / 2} r={80} {...line} />
      <rect x={30} y={H / 2 - 150} width={140} height={300} {...line} />
      <rect x={W - 170} y={H / 2 - 150} width={140} height={300} {...line} />
      <rect x={30} y={H / 2 - 60} width={50} height={120} {...line} />
      <rect x={W - 80} y={H / 2 - 60} width={50} height={120} {...line} />
    </g>
  );
}

function wavy(x: number, y: number, x2: number, y2: number) {
  const len = Math.hypot(x2 - x, y2 - y);
  const steps = Math.max(2, Math.floor(len / 18));
  const nx = -(y2 - y) / len, ny = (x2 - x) / len;
  let d = `M${x} ${y}`;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const amp = i === steps ? 0 : (i % 2 ? 7 : -7);
    d += ` L${x + (x2 - x) * t + nx * amp} ${y + (y2 - y) * t + ny * amp}`;
  }
  return d;
}

export function Element({ el, selected }: { el: El; selected?: boolean }) {
  const sel = selected ? { filter: "drop-shadow(0 0 6px #ffd43b)" } : undefined;
  switch (el.type) {
    case "player":
      return (
        <g style={sel}>
          <circle cx={el.x} cy={el.y} r={20} fill={TEAM_COLORS[el.team]} stroke="#fff" strokeWidth={3} />
          {el.label && (
            <text x={el.x} y={el.y + 6} textAnchor="middle" fontSize={16} fontWeight={700} fill="#fff">{el.label}</text>
          )}
        </g>
      );
    case "cone":
      return <polygon style={sel} points={`${el.x},${el.y - 16} ${el.x - 13},${el.y + 12} ${el.x + 13},${el.y + 12}`} fill="#fd7e14" stroke="#fff" strokeWidth={2} />;
    case "ball":
      return (
        <g style={sel}>
          <circle cx={el.x} cy={el.y} r={10} fill="#fff" stroke="#222" strokeWidth={2} />
          <circle cx={el.x} cy={el.y} r={3.5} fill="#222" />
        </g>
      );
    case "goal":
      return <rect style={sel} x={el.x - 60} y={el.y - 12} width={120} height={24} fill="rgba(255,255,255,.35)" stroke="#fff" strokeWidth={4} />;
    case "arrow": {
      const dash = el.style === "run" ? "14 10" : undefined;
      const d = el.style === "dribble" ? wavy(el.x, el.y, el.x2, el.y2) : `M${el.x} ${el.y} L${el.x2} ${el.y2}`;
      return <path style={sel} d={d} stroke="#fff" strokeWidth={4} fill="none" strokeDasharray={dash} markerEnd="url(#arrowhead)" />;
    }
    case "line":
      return <line style={sel} x1={el.x} y1={el.y} x2={el.x2} y2={el.y2} stroke="#ffe066" strokeWidth={4} />;
    case "free":
      return <polyline style={sel} points={el.points.map((p) => p.join(",")).join(" ")} stroke="#ffe066" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
    case "text":
      return <text style={sel} x={el.x} y={el.y} fontSize={26} fontWeight={700} fill="#fff" textAnchor="middle" paintOrder="stroke" stroke="rgba(0,0,0,.45)" strokeWidth={4}>{el.text}</text>;
  }
}

export function Defs() {
  return (
    <defs>
      <marker id="arrowhead" viewBox="0 0 10 10" refX={7} refY={5} markerWidth={4} markerHeight={4} orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="#fff" />
      </marker>
    </defs>
  );
}

/** Read-only diagram, safe to render on the server. */
/** Plain-language summary of a diagram for screen readers. */
export function describe(d: Diagram) {
  const n = (t: string) => d.elements.filter((e) => e.type === t).length;
  const parts = [[n("player"), "players"], [n("cone"), "cones"], [n("ball"), "balls"], [n("goal"), "goals"], [n("arrow"), "arrows"]]
    .filter(([c]) => c).map(([c, w]) => `${c} ${w}`);
  return `${d.background === "blank" ? "Blank field" : d.background === "court" ? "Court" : d.background === "half" ? "Half pitch" : "Full pitch"}${parts.length ? " with " + parts.join(", ") : ", empty"}`;
}

export function DiagramView({ diagram, className, label }: { diagram: Diagram; className?: string; label?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className ?? "diagram"} role="img" aria-label={`${label ?? "Drill diagram"}: ${describe(diagram)}`}>
      <Defs />
      <Field bg={diagram.background} />
      {diagram.elements.map((el) => <Element key={el.id} el={el} />)}
    </svg>
  );
}

export { Field };
