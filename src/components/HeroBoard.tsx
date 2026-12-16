"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Field } from "./Diagram";
import { H, W } from "./diagram-types";

/* Home-page board that plays each drill: players run on curved paths, the ball is passed flat or lofted
   (it rises, grows and its shadow stays on the ground), and trails draw behind.
   Positions are pure functions of time, so pausing or reduced motion just freezes t. */

type Pt = [number, number];
type BallKind = "basketball" | "football" | "tennis" | "volleyball" | "handball";
type Player = { id: string; team: "A" | "B"; at: Pt; label?: string };
type Move = { kind: "run" | "dribble"; who: string; to: Pt; at: number; dur: number; bend: number };
type Pass = { kind: "pass"; at: number; dur: number; arc: number; target?: string; to?: Pt };
type Demo = {
  sport: string; title: string; meta: string; background: string; ball: BallKind; surface: "wood" | "grass" | "hard";
  players: Player[]; cones?: Pt[]; start: { holder?: string; at?: Pt }; acts: (Move | Pass)[];
};

const p = (id: string, team: "A" | "B", x: number, y: number, label?: string): Player => ({ id, team, at: [x, y], label });
/** bend: sideways bulge of the path in px (curved run). */
const run = (who: string, x: number, y: number, at: number, dur: number, bend = 0): Move => ({ kind: "run", who, to: [x, y], at, dur, bend });
const dribble = (who: string, x: number, y: number, at: number, dur: number, bend = 0): Move => ({ kind: "dribble", who, to: [x, y], at, dur, bend });
/** arc: peak height of the ball in px (0 = flat pass). */
const pass = (at: number, dur: number, target: string, arc = 0): Pass => ({ kind: "pass", at, dur, target, arc });
const shot = (x: number, y: number, at: number, dur: number, arc = 0): Pass => ({ kind: "pass", at, dur, to: [x, y], arc });

const DEMOS: Demo[] = [
  { sport: "Basketball", title: "Pick and roll", meta: "Main part · 20 min · ages 14+", background: "basketball-half", ball: "basketball", surface: "wood",
    players: [p("x1", "B", 500, 420, "X"), p("x5", "B", 565, 285, "X"), p("x2", "B", 230, 215, "X"), p("x3", "B", 770, 225, "X"),
      p("1", "A", 500, 480, "1"), p("5", "A", 610, 330, "5"), p("2", "A", 190, 170, "2"), p("3", "A", 820, 190, "3"), p("4", "A", 330, 300, "4")],
    start: { holder: "1" },
    acts: [run("5", 548, 418, 0, 0.9, 15), dribble("1", 690, 365, 0.9, 1.2, -35), run("x1", 565, 448, 1.0, 1.0, 20), run("x5", 648, 330, 1.6, 0.8),
      run("5", 525, 160, 2.0, 1.1, 45), run("x3", 720, 260, 1.8, 0.9), pass(2.6, 0.45, "5", 18), shot(500, 75, 3.2, 0.55, 70)] },
  { sport: "Football", title: "Finishing from crosses", meta: "Main part · 25 min · from the drill library", background: "half", ball: "football", surface: "grass",
    players: [p("gk", "B", 500, 92, "GK"), p("d4", "B", 420, 230, "4"), p("d5", "B", 600, 240, "5"),
      p("7", "A", 880, 540, "7"), p("9", "A", 470, 420, "9"), p("10", "A", 640, 470, "10")],
    cones: [[760, 560], [860, 560]], start: { holder: "7" },
    acts: [dribble("7", 850, 320, 0, 1.4, 25), run("9", 455, 185, 0.7, 1.5, -60), run("10", 630, 215, 0.9, 1.5, 45), run("d4", 412, 210, 1.3, 1.0, -20),
      run("d5", 668, 232, 1.4, 0.9), pass(2.0, 0.75, "9", 95), run("gk", 468, 92, 2.6, 0.4), shot(565, 36, 2.8, 0.35, 12)] },
  { sport: "Tennis", title: "Serve and volley", meta: "Main part · 15 min · adults", background: "tennis", ball: "tennis", surface: "hard",
    players: [p("s", "A", 112, 385, "S"), p("r", "B", 900, 225, "R")], cones: [[672, 212], [672, 292]], start: { holder: "s" },
    acts: [shot(650, 250, 0.3, 0.6, 60), run("r", 882, 250, 0.4, 0.5, -10), run("s", 390, 340, 0.6, 1.2, 25), pass(0.9, 0.6, "r", 30),
      pass(1.5, 0.65, "s", 45), shot(830, 430, 2.2, 0.5, 15)] },
  { sport: "Volleyball", title: "Reception to attack", meta: "Main part · 20 min · ages 12+", background: "volleyball", ball: "volleyball", surface: "hard",
    players: [p("b1", "B", 545, 200), p("b2", "B", 545, 320), p("b3", "B", 545, 440),
      p("5", "A", 240, 210, "5"), p("6", "A", 240, 330, "6"), p("1", "A", 240, 450, "1"), p("4", "A", 380, 190, "4"), p("set", "A", 440, 330, "S"), p("2", "A", 430, 450, "2")],
    start: { at: [760, 430] },
    acts: [pass(0.2, 0.8, "6", 110), pass(1.05, 0.65, "set", 90), run("4", 458, 200, 1.2, 0.8, -30), pass(1.75, 0.55, "4", 100), run("b1", 522, 205, 1.9, 0.4),
      run("b2", 528, 240, 1.9, 0.45), shot(770, 440, 2.35, 0.28, 0)] },
  { sport: "Handball", title: "2-on-1 fast break", meta: "Warm-up · 10 min · all ages", background: "handball", ball: "handball", surface: "hard",
    players: [p("x", "B", 820, 250, "X"), p("gk", "B", 945, 320, "GK"), p("7", "A", 300, 320, "7"), p("9", "A", 420, 180, "9"), p("3", "A", 420, 460, "3")],
    start: { holder: "7" },
    acts: [dribble("7", 480, 300, 0, 1.0, 15), run("9", 640, 190, 0.3, 1.6, -25), run("3", 720, 420, 0.3, 1.8, 35), pass(1.0, 0.5, "9", 22),
      run("x", 690, 235, 1.2, 0.8, 10), pass(1.9, 0.5, "3", 22), run("gk", 945, 348, 2.55, 0.35), shot(955, 298, 2.6, 0.3, 10)] },
];

const START = 0.7; // players pop in before the play starts
const HOLD = 1.8;  // pause on the finished play before the next sport
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const endOf = (d: Demo) => Math.max(...d.acts.map((a) => a.at + a.dur));

/** Point k along a quadratic curve from a to b that bulges `bend` px to the side. */
function curve(a: Pt, b: Pt, bend: number, k: number): Pt {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const c: Pt = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / len) * bend, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / len) * bend];
  const u = 1 - k;
  return [u * u * a[0] + 2 * u * k * c[0] + k * k * b[0], u * u * a[1] + 2 * u * k * c[1] + k * k * b[1]];
}

function posAt(d: Demo, id: string, t: number): Pt {
  let pos = d.players.find((x) => x.id === id)!.at;
  for (const a of d.acts) if (a.kind !== "pass" && a.who === id && t > a.at) pos = curve(pos, a.to, a.bend, ease(clamp01((t - a.at) / a.dur)));
  return pos;
}

const dribbling = (d: Demo, id: string, t: number) => d.acts.some((a) => a.kind === "dribble" && a.who === id && t > a.at && t < a.at + a.dur);

/** Ball on the ground (g), its height above it (h) and spin, replaying passes up to time t. */
function ballAt(d: Demo, t: number): { g: Pt; h: number; spin: number } {
  let holder = d.start.holder, rest = d.start.at ?? [0, 0];
  const held = (tt: number): Pt => (holder ? ((q) => [q[0] + 16, q[1] + 14] as Pt)(posAt(d, holder, tt)) : rest);
  for (const a of d.acts) {
    if (a.kind !== "pass" || t <= a.at) continue;
    const from = held(a.at);
    const to = (tt: number): Pt => (a.target ? ((q) => [q[0] + 16, q[1] + 14] as Pt)(posAt(d, a.target, tt)) : a.to!);
    if (t < a.at + a.dur) {
      const k = clamp01((t - a.at) / a.dur);
      return { g: lerp(from, to(t), k), h: a.arc * 4 * k * (1 - k), spin: (t - a.at) * 900 };
    }
    if (a.target) holder = a.target; else { holder = undefined; rest = a.to!; }
  }
  const bounce = holder && d.ball !== "football" && dribbling(d, holder, t) ? Math.abs(Math.sin(t * 12)) * 14 : 0;
  return { g: held(t), h: bounce, spin: 0 };
}

const pts = (list: Pt[]) => list.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" ");

function Trails({ d, t }: { d: Demo; t: number }) {
  return (
    <g fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" opacity={0.85}>
      {d.acts.map((a, k) => {
        if (t <= a.at) return null;
        const kc = clamp01((t - a.at) / a.dur), n = Math.max(2, Math.ceil(28 * kc));
        if (a.kind === "pass") {
          const from = ballAt(d, a.at).g, end = ballAt(d, Math.min(t, a.at + a.dur - 1e-4)).g;
          // Lofted passes draw their flight arc (lifted off the ground line), flat ones a straight line.
          const line = Array.from({ length: n + 1 }, (_, i) => {
            const s = (i / n) * kc, q = lerp(from, end, kc ? s / kc : 0);
            return [q[0], q[1] - a.arc * 4 * s * (1 - s)] as Pt;
          });
          return <polyline key={k} points={pts(line)} strokeDasharray={a.arc > 40 ? "2 9" : undefined} markerEnd="url(#hb-head)" />;
        }
        const start = posAt(d, a.who, a.at);
        const line = Array.from({ length: n + 1 }, (_, i) => curve(start, a.to, a.bend, ease((i / n) * kc)));
        if (a.kind === "dribble") {
          // Zig-zag along the run for a dribble.
          const z = line.map((q, i) => {
            const r = line[Math.min(i + 1, line.length - 1)], l = line[Math.max(i - 1, 0)];
            const dx = r[0] - l[0], dy = r[1] - l[1], m = Math.hypot(dx, dy) || 1, amp = i % 2 ? 6 : -6;
            return [q[0] - (dy / m) * amp, q[1] + (dx / m) * amp] as Pt;
          });
          return <polyline key={k} points={pts(z)} markerEnd="url(#hb-head)" />;
        }
        return <polyline key={k} points={pts(line)} strokeDasharray="12 9" markerEnd="url(#hb-head)" />;
      })}
    </g>
  );
}

function Ball({ kind, spin }: { kind: BallKind; spin: number }) {
  switch (kind) {
    case "basketball":
      return <g transform={`rotate(${spin})`}><circle r={12} fill="url(#hb-bb)" stroke="#3b1a07" strokeWidth={1.2} />
        <path d="M-12 0 H12 M0 -12 V12 M-8 -9 Q-3 0 -8 9 M8 -9 Q3 0 8 9" stroke="#3b1a07" strokeWidth={1.2} fill="none" /></g>;
    case "tennis":
      return <g transform={`rotate(${spin})`}><circle r={8} fill="url(#hb-tb)" /><path d="M-6 -5 Q0 0 -6 5 M6 -5 Q0 0 6 5" stroke="#fff" strokeWidth={1.4} fill="none" /></g>;
    case "volleyball":
      return <g transform={`rotate(${spin})`}><circle r={12} fill="url(#hb-wb)" stroke="#1d3d7a" strokeWidth={1} />
        <path d="M0 -12 Q-4 0 4 11 M-11 -4 Q0 -2 9 -8 M-10 7 Q0 3 8 9" stroke="#1d4fb8" strokeWidth={3} fill="none" /></g>;
    case "handball":
      return <g transform={`rotate(${spin})`}><circle r={11} fill="url(#hb-wb)" stroke="#222" strokeWidth={1} />
        <path d="M-11 0 Q0 -7 11 0" stroke="#d6336c" strokeWidth={4} fill="none" /><path d="M-7 8 Q0 3 7 8" stroke="#1c7ed6" strokeWidth={3} fill="none" /></g>;
    default:
      return <g transform={`rotate(${spin})`}><circle r={11} fill="url(#hb-wb)" stroke="#222" strokeWidth={1} />
        <polygon points="0,-4.5 4.3,-1.4 2.6,3.6 -2.6,3.6 -4.3,-1.4" fill="#222" />
        <path d="M0 -4.5 V-11 M4.3 -1.4 L10.5 -3.4 M2.6 3.6 L6.5 8.9 M-2.6 3.6 L-6.5 8.9 M-4.3 -1.4 L-10.5 -3.4" stroke="#222" strokeWidth={1.2} /></g>;
  }
}

function Defs() {
  return (
    <defs>
      <marker id="hb-head" viewBox="0 0 10 10" refX={6} refY={5} markerWidth={4} markerHeight={4} orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="#fff" />
      </marker>
      <filter id="hb-shadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx={3} dy={6} stdDeviation={3.5} floodOpacity={0.45} /></filter>
      <filter id="hb-blur"><feGaussianBlur stdDeviation={2.5} /></filter>
      <radialGradient id="hb-A" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#ff6b6b" /><stop offset=".55" stopColor="#d62828" /><stop offset="1" stopColor="#8f1414" /></radialGradient>
      <radialGradient id="hb-B" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#5aa9ff" /><stop offset=".55" stopColor="#1c6fd6" /><stop offset="1" stopColor="#0d3f86" /></radialGradient>
      <radialGradient id="hb-bb" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#ffa25a" /><stop offset=".6" stopColor="#e2661c" /><stop offset="1" stopColor="#8f3a08" /></radialGradient>
      <radialGradient id="hb-tb" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#f4ff9a" /><stop offset=".6" stopColor="#cde632" /><stop offset="1" stopColor="#7f9412" /></radialGradient>
      <radialGradient id="hb-wb" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#ffffff" /><stop offset=".65" stopColor="#ececec" /><stop offset="1" stopColor="#9c9c9c" /></radialGradient>
    </defs>
  );
}

/** Static surface: field markings plus texture, lighting and vignette. Rendered once per sport. */
const Surface = memo(function Surface({ background, surface }: { background: string; surface: Demo["surface"] }) {
  const grain = surface === "wood" ? "0.004 0.22" : surface === "grass" ? "0.55 0.35" : "0.8";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="diagram hb-surface" aria-hidden="true">
      <defs>
        <filter id={`hb-tex-${surface}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency={grain} numOctaves={3} seed={7} />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.25" />
        </filter>
        <radialGradient id="hb-vignette" cx="50%" cy="45%" r="75%"><stop offset=".55" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.55} /></radialGradient>
        <linearGradient id="hb-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity={0.16} /><stop offset=".5" stopColor="#fff" stopOpacity={0} /></linearGradient>
      </defs>
      <Field bg={background} />
      <rect width={W} height={H} filter={`url(#hb-tex-${surface})`} opacity={surface === "wood" ? 0.24 : surface === "grass" ? 0.22 : 0.16} style={{ mixBlendMode: "multiply" }} />
      <rect width={W} height={H} fill="url(#hb-light)" />
      <rect width={W} height={H} fill="url(#hb-vignette)" />
    </svg>
  );
});

export default function HeroBoard() {
  const [i, setI] = useState(0);
  const [t, setT] = useState(0);
  const paused = useRef(false);
  const d = DEMOS[i];
  const total = START + endOf(d) + HOLD;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setT(START + endOf(d)); return; }
    let raf = 0, last = performance.now(), time = 0;
    setT(0);
    const tick = (now: number) => {
      if (!paused.current) time += Math.min(0.05, (now - last) / 1000);
      last = now;
      if (time >= total) { setI((x) => (x + 1) % DEMOS.length); return; }
      setT(time);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i, d, total]);

  const play = Math.max(0, t - START);
  const ball = ballAt(d, play);
  const lift = ball.h;
  return (
    <figure className="hero-board" onMouseEnter={() => (paused.current = true)} onMouseLeave={() => (paused.current = false)}>
      <div className="hb-tabs" role="tablist" aria-label="Example drills by sport">
        {DEMOS.map((x, k) => (
          <button key={x.sport} type="button" role="tab" aria-selected={k === i} className={k === i ? "on" : ""} onClick={() => setI(k)}>
            {x.sport}
          </button>
        ))}
      </div>
      <div className="hb-stage" key={d.sport}>
        <Surface background={d.background} surface={d.surface} />
        <svg viewBox={`0 0 ${W} ${H}`} className="diagram hb-play" role="img"
          aria-label={`Animated example ${d.sport.toLowerCase()} drill: ${d.title}, ${d.players.length} players`}>
          <Defs />
          {d.cones?.map(([x, y], k) => (
            <g key={k} transform={`translate(${x} ${y})`}><g className="hb-pop" style={{ ["--i" as string]: k }} filter="url(#hb-shadow)">
              <ellipse cy={11} rx={15} ry={5} fill="#c2410c" />
              <polygon points="0,-15 -11,11 11,11" fill="#f97316" /><polygon points="0,-15 -3,-7 3,-7" fill="#fed7aa" />
            </g></g>
          ))}
          <Trails d={d} t={play} />
          {d.players.map((pl, k) => {
            const [x, y] = posAt(d, pl.id, play);
            const face = (Math.atan2(ball.g[1] - y, ball.g[0] - x) * 180) / Math.PI;
            return (
              <g key={pl.id} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                <g className="hb-pop" style={{ ["--i" as string]: k }}>
                  <g filter="url(#hb-shadow)">
                    <circle r={21} fill={`url(#hb-${pl.team})`} stroke="#fff" strokeWidth={2.5} />
                    <path d="M27 0 L20 -6 L20 6 Z" fill="#fff" transform={`rotate(${face.toFixed(1)})`} opacity={0.9} />
                  </g>
                  {pl.label && <text y={6} textAnchor="middle" fontSize={16} fontWeight={800} fill="#fff" style={{ paintOrder: "stroke" }} stroke="rgba(0,0,0,.25)" strokeWidth={2}>{pl.label}</text>}
                </g>
              </g>
            );
          })}
          <g transform={`translate(${ball.g[0].toFixed(1)} ${ball.g[1].toFixed(1)})`}>
            <g className="hb-pop" style={{ ["--i" as string]: d.players.length }}>
              <ellipse cx={lift * 0.35} cy={4 + lift * 0.15} rx={11 * (1 - Math.min(0.5, lift / 260))} ry={4.5 * (1 - Math.min(0.5, lift / 260))}
                fill="#000" opacity={0.4 * (1 - Math.min(0.7, lift / 160))} filter="url(#hb-blur)" />
              <g transform={`translate(0 ${(-lift).toFixed(1)}) scale(${(1 + lift / 220).toFixed(3)})`}><Ball kind={d.ball} spin={ball.spin} /></g>
            </g>
          </g>
        </svg>
      </div>
      <figcaption>
        <div><b>{d.title}</b><span>{d.meta}</span></div>
        <div className="hb-progress" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(1, t / total)})` }} /></div>
      </figcaption>
    </figure>
  );
}
