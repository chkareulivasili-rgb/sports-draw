import type { ReactNode } from "react";
import { H, W } from "./diagram-types";

/* Field and court backgrounds for the drill board, drawn in a 1000x640 viewBox.
   Markings are simplified and roughly to scale: enough for a coach to recognise the playing area. */

const L = { stroke: "rgba(255,255,255,.88)", strokeWidth: 3, fill: "none" } as const;
const C = W / 2, M = H / 2; // centre x, middle y

const fill = (color: string) => <rect width={W} height={H} fill={color} />;
const stripes = (a: string, b: string, n = 10) =>
  Array.from({ length: n }, (_, i) => <rect key={i} x={(i * W) / n} width={W / n} height={H} fill={i % 2 ? a : b} />);
const grass = () => stripes("#3f8f4a", "#46994f");
const vline = (x: number, y1: number, y2: number, p: object = {}) => <line x1={x} y1={y1} x2={x} y2={y2} {...L} {...p} />;
/** Both sides of a symmetric pitch: draws `f` as-is and mirrored on the halfway line. */
const both = (f: ReactNode) => <>{f}<g transform={`translate(${W} 0) scale(-1 1)`}>{f}</g></>;
const net = (y1: number, y2: number) => <line x1={C} y1={y1} x2={C} y2={y2} stroke="#f4f4f4" strokeWidth={5} strokeDasharray="2 4" />;
const posts = (x: number, half: number) => (
  <g stroke="#fff" strokeWidth={5}><line x1={x} y1={M - half} x2={x} y2={M + half} /><circle cx={x} cy={M - half} r={4} fill="#fff" /><circle cx={x} cy={M + half} r={4} fill="#fff" /></g>
);

type Field = { id: string; label: string; sport: string; draw: () => ReactNode };

export const FIELDS: Field[] = [
  { id: "full", sport: "Football (soccer)", label: "Full pitch", draw: () => (
    <>{grass()}
      <rect x={30} y={30} width={W - 60} height={H - 60} {...L} />
      {vline(C, 30, H - 30)}<circle cx={C} cy={M} r={80} {...L} /><circle cx={C} cy={M} r={4} fill="#fff" />
      {both(<><rect x={30} y={M - 150} width={140} height={300} {...L} /><rect x={30} y={M - 60} width={50} height={120} {...L} />
        <circle cx={125} cy={M} r={4} fill="#fff" /><path d={`M170 ${M - 60} A80 80 0 0 1 170 ${M + 60}`} {...L} />
        <rect x={16} y={M - 35} width={14} height={70} {...L} /></>)}
    </>) },
  { id: "half", sport: "Football (soccer)", label: "Half pitch", draw: () => (
    <>{grass()}
      <rect x={40} y={20} width={W - 80} height={H - 20} {...L} />
      <rect x={C - 220} y={20} width={440} height={170} {...L} /><rect x={C - 100} y={20} width={200} height={60} {...L} />
      <circle cx={C} cy={140} r={4} fill="#fff" />
      <path d={`M${C - 90} 190 A110 110 0 0 0 ${C + 90} 190`} {...L} />
      <path d={`M${C - 110} ${H} A110 110 0 0 1 ${C + 110} ${H}`} {...L} />
    </>) },
  { id: "futsal", sport: "Football (soccer)", label: "Futsal court", draw: () => (
    <>{fill("#2f6aa8")}<rect x={40} y={40} width={W - 80} height={H - 80} fill="#3b7bc0" />
      <rect x={40} y={40} width={W - 80} height={H - 80} {...L} />
      {vline(C, 40, H - 40)}<circle cx={C} cy={M} r={60} {...L} />
      {both(<><path d={`M40 ${M - 160} A150 150 0 0 1 190 ${M - 10} L190 ${M + 10} A150 150 0 0 1 40 ${M + 160}`} {...L} />
        <circle cx={190} cy={M} r={4} fill="#fff" /><rect x={26} y={M - 30} width={14} height={60} {...L} /></>)}
    </>) },
  { id: "court", sport: "Basketball", label: "Full court", draw: () => (
    <>{fill("#b9773f")}<rect x={40} y={40} width={W - 80} height={H - 80} fill="#c98b52" />
      <rect x={40} y={40} width={W - 80} height={H - 80} {...L} />
      {vline(C, 40, H - 40)}<circle cx={C} cy={M} r={60} {...L} />
      {both(<><rect x={40} y={M - 80} width={190} height={160} {...L} fill="rgba(160,60,30,.35)" />
        <circle cx={230} cy={M} r={60} {...L} />
        <path d={`M40 70 L180 70 A265 265 0 0 1 180 ${H - 70} L40 ${H - 70}`} {...L} />
        {vline(80, M - 30, M + 30, { strokeWidth: 5 })}<circle cx={92} cy={M} r={10} stroke="#ff6b1a" strokeWidth={3} fill="none" /></>)}
    </>) },
  { id: "basketball-half", sport: "Basketball", label: "Half court (also 3x3)", draw: () => (
    <>{fill("#b9773f")}<rect x={100} y={20} width={800} height={H - 20} fill="#c98b52" />
      <rect x={100} y={20} width={800} height={H - 20} {...L} />
      <rect x={420} y={20} width={160} height={230} {...L} fill="rgba(160,60,30,.35)" />
      <circle cx={C} cy={250} r={80} {...L} />
      <path d={`M140 20 L140 150 A368 368 0 0 0 860 150 L860 20`} {...L} />
      <line x1={470} y1={58} x2={530} y2={58} {...L} strokeWidth={5} /><circle cx={C} cy={75} r={11} stroke="#ff6b1a" strokeWidth={3} fill="none" />
      <path d={`M440 ${H} A60 60 0 0 1 560 ${H}`} {...L} />
    </>) },
  { id: "volleyball", sport: "Volleyball", label: "Indoor court", draw: () => (
    <>{fill("#3a78c2")}<rect x={140} y={140} width={720} height={360} fill="#e3863b" />
      <rect x={140} y={140} width={720} height={360} {...L} />
      {vline(380, 140, 500)}{vline(620, 140, 500)}
      {net(115, 525)}
    </>) },
  { id: "beach-volleyball", sport: "Volleyball", label: "Beach court", draw: () => (
    <>{fill("#e3c487")}<rect x={180} y={160} width={640} height={320} fill="#ecd29b" />
      <rect x={180} y={160} width={640} height={320} stroke="#1f4e8c" strokeWidth={5} fill="none" />
      <line x1={C} y1={135} x2={C} y2={505} stroke="#222" strokeWidth={4} strokeDasharray="3 4" />
    </>) },
  { id: "handball", sport: "Handball", label: "Court", draw: () => (
    <>{fill("#2f5f99")}<rect x={40} y={90} width={920} height={460} fill="#3a6fb0" />
      <rect x={40} y={90} width={920} height={460} {...L} />
      {vline(C, 90, 550)}<circle cx={C} cy={M} r={4} fill="#fff" />
      {both(<><path d={`M40 ${M - 173} A138 138 0 0 1 178 ${M - 35} L178 ${M + 35} A138 138 0 0 1 40 ${M + 173}`} {...L} fill="rgba(255,255,255,.12)" />
        <path d={`M40 95 A190 190 0 0 1 230 ${M - 35} L230 ${M + 35} A190 190 0 0 1 40 545`} {...L} strokeDasharray="14 12" />
        {vline(201, M - 10, M + 10)}<rect x={25} y={M - 35} width={15} height={70} {...L} /></>)}
    </>) },
  { id: "tennis", sport: "Tennis", label: "Court", draw: () => (
    <>{fill("#4f8a5b")}<rect x={120} y={145} width={760} height={350} fill="#3f6fb5" />
      <rect x={120} y={145} width={760} height={350} {...L} />
      <line x1={120} y1={189} x2={880} y2={189} {...L} /><line x1={120} y1={451} x2={880} y2={451} {...L} />
      {vline(295, 189, 451)}{vline(705, 189, 451)}
      <line x1={295} y1={M} x2={705} y2={M} {...L} />
      <line x1={120} y1={M} x2={134} y2={M} {...L} /><line x1={866} y1={M} x2={880} y2={M} {...L} />
      {net(125, 515)}
    </>) },
  { id: "padel", sport: "Padel", label: "Court", draw: () => (
    <>{fill("#1d3f6b")}<rect x={180} y={160} width={640} height={320} fill="#2f6db5" />
      <rect x={180} y={160} width={640} height={320} {...L} />
      {vline(278, 160, 480)}{vline(722, 160, 480)}
      <line x1={278} y1={M} x2={722} y2={M} {...L} />
      <path d="M260 160 L180 160 L180 480 L260 480 M740 160 L820 160 L820 480 L740 480" stroke="rgba(190,225,255,.6)" strokeWidth={9} fill="none" />
      {net(150, 490)}
    </>) },
  { id: "pickleball", sport: "Pickleball", label: "Court", draw: () => (
    <>{fill("#3e7a53")}<rect x={170} y={170} width={660} height={300} fill="#2f6aa8" />
      <rect x={395} y={170} width={210} height={300} fill="#4a86c4" />
      <rect x={170} y={170} width={660} height={300} {...L} />
      {vline(395, 170, 470)}{vline(605, 170, 470)}
      <line x1={170} y1={M} x2={395} y2={M} {...L} /><line x1={605} y1={M} x2={830} y2={M} {...L} />
      {net(155, 485)}
    </>) },
  { id: "rugby", sport: "Rugby", label: "Pitch (union / league)", draw: () => (
    <>{grass()}
      <rect x={40} y={51} width={920} height={537} {...L} />
      {both(<>{vline(117, 51, 588)}{vline(286, 51, 588)}{vline(423, 51, 588, { strokeDasharray: "16 14" })}
        <line x1={47} y1={140} x2={47} y2={500} {...L} strokeDasharray="10 12" />{posts(117, 22)}</>)}
      {vline(C, 51, 588)}
    </>) },
  { id: "american-football", sport: "American football", label: "Field", draw: () => (
    <>{grass()}
      <rect x={40} y={116} width={77} height={409} fill="#2f6f3a" /><rect x={883} y={116} width={77} height={409} fill="#2f6f3a" />
      <rect x={40} y={116} width={920} height={409} {...L} />
      {Array.from({ length: 21 }, (_, i) => <g key={i}>{vline(117 + i * 38.3, 116, 525, { strokeWidth: i % 2 ? 2 : 3 })}</g>)}
      {[10, 20, 30, 40, 50, 40, 30, 20, 10].map((n, i) => (
        <text key={i} x={117 + (i + 1) * 76.6} y={170} fill="rgba(255,255,255,.85)" fontSize={22} fontWeight={700} textAnchor="middle">{n}</text>
      ))}
      {Array.from({ length: 99 }, (_, i) => <g key={i}>
        <line x1={117 + (i + 1) * 7.66} y1={286} x2={117 + (i + 1) * 7.66} y2={296} stroke="#fff" strokeWidth={1.5} />
        <line x1={117 + (i + 1) * 7.66} y1={345} x2={117 + (i + 1) * 7.66} y2={355} stroke="#fff" strokeWidth={1.5} /></g>)}
    </>) },
  { id: "field-hockey", sport: "Field hockey", label: "Pitch", draw: () => (
    <>{stripes("#2f68ad", "#3473ba")}
      <rect x={40} y={43} width={920} height={554} {...L} />
      {vline(C, 43, 597)}
      {both(<>{vline(271, 43, 597)}
        <path d={`M40 ${M - 165} A147 147 0 0 1 187 ${M - 18} L187 ${M + 18} A147 147 0 0 1 40 ${M + 165}`} {...L} />
        <path d={`M40 ${M - 214} A196 196 0 0 1 236 ${M - 18} L236 ${M + 18} A196 196 0 0 1 40 ${M + 214}`} {...L} strokeDasharray="12 14" />
        <rect x={28} y={M - 18} width={12} height={36} {...L} /></>)}
    </>) },
  { id: "netball", sport: "Netball", label: "Court", draw: () => (
    <>{fill("#2f6a5e")}<rect x={40} y={90} width={920} height={460} fill="#3a7d6b" />
      <rect x={40} y={90} width={920} height={460} {...L} />
      {vline(347, 90, 550)}{vline(653, 90, 550)}<circle cx={C} cy={M} r={14} {...L} />
      {both(<><path d={`M40 ${M - 148} A148 148 0 0 1 40 ${M + 148}`} {...L} /><circle cx={52} cy={M} r={7} stroke="#ff6b1a" strokeWidth={3} fill="none" /></>)}
    </>) },
  { id: "water-polo", sport: "Water polo", label: "Pool", draw: () => (
    <>{fill("#1f6fa3")}<rect x={150} y={40} width={700} height={560} fill="#2d8fc9" />
      <rect x={150} y={40} width={700} height={560} {...L} />
      {both(<>{vline(206, 40, 600, { stroke: "#ff5a5a" })}{vline(290, 40, 600, { stroke: "#ffd43b" })}
        <rect x={134} y={M - 45} width={16} height={90} {...L} /></>)}
      {vline(C, 40, 600)}
    </>) },
  { id: "baseball", sport: "Baseball / softball", label: "Diamond", draw: () => (
    <>{fill("#2f6f3a")}
      <path d={`M${C} 600 L80 180 A594 594 0 0 1 920 180 Z`} fill="#46994f" />
      <path d={`M${C} 600 L323 423 A250 250 0 0 1 677 423 Z`} fill="#c8935a" />
      <path d={`M${C} 568 L398 466 L${C} 364 L602 466 Z`} fill="#46994f" />
      <circle cx={C} cy={466} r={20} fill="#c8935a" />
      <path d={`M${C} 600 L80 180 M${C} 600 L920 180`} {...L} />
      <path d={`M80 180 A594 594 0 0 1 920 180`} stroke="#e8e2c9" strokeWidth={6} fill="none" />
      {[[634, 466], [C, 332], [366, 466]].map(([x, y]) => <rect key={x + "" + y} x={x - 8} y={y - 8} width={16} height={16} fill="#fff" transform={`rotate(45 ${x} ${y})`} />)}
      <path d={`M${C - 8} 596 L${C + 8} 596 L${C + 8} 604 L${C} 610 L${C - 8} 604 Z`} fill="#fff" />
    </>) },
  { id: "cricket", sport: "Cricket", label: "Oval", draw: () => (
    <>{fill("#2f6f3a")}
      <ellipse cx={C} cy={M} rx={460} ry={300} fill="#46994f" />
      <ellipse cx={C} cy={M} rx={460} ry={300} {...L} />
      <ellipse cx={C} cy={M} rx={250} ry={170} {...L} strokeDasharray="12 12" />
      <rect x={430} y={306} width={140} height={28} fill="#d9c38a" />
      {vline(442, 302, 338, { strokeWidth: 2 })}{vline(558, 302, 338, { strokeWidth: 2 })}
    </>) },
  { id: "lacrosse", sport: "Lacrosse", label: "Field", draw: () => (
    <>{grass()}
      <rect x={40} y={69} width={920} height={502} {...L} />
      {vline(C, 69, 571)}
      {both(<>{vline(333, 69, 571)}<circle cx={165} cy={M} r={25} {...L} />
        <path d={`M165 ${M - 12} L150 ${M} L165 ${M + 12}`} stroke="#fff" strokeWidth={3} fill="none" /></>)}
      <path d={`M${C - 8} ${M - 8} L${C + 8} ${M + 8} M${C + 8} ${M - 8} L${C - 8} ${M + 8}`} {...L} />
    </>) },
  { id: "gaelic", sport: "Gaelic football / hurling", label: "Pitch", draw: () => (
    <>{grass()}
      <rect x={40} y={57} width={920} height={526} {...L} />
      {vline(C, 57, 583)}
      {both(<>{vline(85, 57, 583)}{vline(131, 57, 583)}{vline(296, 57, 583)}
        <rect x={40} y={M - 62} width={85} height={124} {...L} /><rect x={40} y={M - 46} width={30} height={92} {...L} />
        <path d={`M131 ${M - 85} A85 85 0 0 1 131 ${M + 85}`} {...L} />{posts(40, 21)}</>)}
    </>) },
  { id: "aussie-rules", sport: "Australian rules", label: "Oval", draw: () => (
    <>{fill("#2f6f3a")}
      <defs><clipPath id="afl-oval"><ellipse cx={C} cy={M} rx={460} ry={290} /></clipPath></defs>
      <ellipse cx={C} cy={M} rx={460} ry={290} fill="#46994f" />
      <g clipPath="url(#afl-oval)">
        <circle cx={40} cy={M} r={279} {...L} /><circle cx={960} cy={M} r={279} {...L} />
      </g>
      <ellipse cx={C} cy={M} rx={460} ry={290} {...L} />
      <rect x={C - 140} y={M - 140} width={280} height={280} {...L} />
      <circle cx={C} cy={M} r={28} {...L} /><circle cx={C} cy={M} r={8} {...L} />
      {both(<><rect x={40} y={M - 18} width={50} height={36} {...L} />{posts(40, 18)}</>)}
    </>) },
  { id: "floorball", sport: "Floorball", label: "Rink", draw: () => (
    <>{fill("#2a5a8c")}<rect x={40} y={90} width={920} height={460} rx={40} fill="#3a6fb0" />
      <rect x={40} y={90} width={920} height={460} rx={40} {...L} />
      {vline(C, 90, 550)}<circle cx={C} cy={M} r={4} fill="#fff" />
      {both(<><rect x={105} y={M - 58} width={92} height={116} {...L} /><rect x={121} y={M - 20} width={14} height={40} {...L} /></>)}
    </>) },
  { id: "blank", sport: "Other", label: "Blank field", draw: () => fill("#3f8f4a") },
];

const BY_ID = new Map(FIELDS.map((f) => [f.id, f]));
export const fieldFor = (id: string) => BY_ID.get(id) ?? BY_ID.get("blank")!;
export const fieldName = (id: string) => { const f = fieldFor(id); return f.id === "blank" ? f.label : `${f.sport} ${f.label.toLowerCase()}`; };

/** Fields grouped by sport, in list order, for the picker. */
export const FIELD_GROUPS = [...new Set(FIELDS.map((f) => f.sport))].map((sport) => ({ sport, fields: FIELDS.filter((f) => f.sport === sport) }));
