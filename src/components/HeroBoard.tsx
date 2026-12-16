"use client";

import { useEffect, useRef, useState } from "react";
import { Defs, Field, TEAM_COLORS } from "./Diagram";
import { H, W } from "./diagram-types";

/* Home-page board that plays each drill: players run, the ball travels, trails draw behind them.
   Timeline in seconds; positions are computed from the time, so pausing or reduced motion just freezes t. */

type Pt = [number, number];
type Player = { id: string; team: "A" | "B"; at: Pt; label?: string };
type Move = { kind: "run" | "dribble"; who: string; to: Pt; at: number; dur: number };
type Pass = { kind: "pass"; at: number; dur: number; target?: string; to?: Pt };
type Demo = {
  sport: string; title: string; meta: string; background: string;
  players: Player[]; cones?: Pt[]; ball: { holder?: string; at?: Pt }; acts: (Move | Pass)[];
};

const p = (id: string, team: "A" | "B", x: number, y: number, label?: string): Player => ({ id, team, at: [x, y], label });
const run = (who: string, x: number, y: number, at: number, dur: number): Move => ({ kind: "run", who, to: [x, y], at, dur });
const dribble = (who: string, x: number, y: number, at: number, dur: number): Move => ({ kind: "dribble", who, to: [x, y], at, dur });
const pass = (at: number, dur: number, target: string): Pass => ({ kind: "pass", at, dur, target });
const shot = (x: number, y: number, at: number, dur: number): Pass => ({ kind: "pass", at, dur, to: [x, y] });

const DEMOS: Demo[] = [
  { sport: "Basketball", title: "Pick and roll", meta: "Main part · 20 min · ages 14+", background: "basketball-half",
    players: [p("x1", "B", 500, 420, "X"), p("x5", "B", 565, 285, "X"), p("x2", "B", 230, 215, "X"), p("x3", "B", 770, 225, "X"),
      p("1", "A", 500, 480, "1"), p("5", "A", 610, 330, "5"), p("2", "A", 190, 170, "2"), p("3", "A", 820, 190, "3"), p("4", "A", 330, 300, "4")],
    ball: { holder: "1" },
    acts: [run("5", 548, 418, 0, 0.9), dribble("1", 690, 365, 0.9, 1.1), run("x1", 560, 445, 1.0, 1.0), run("x5", 645, 330, 1.6, 0.8),
      run("5", 525, 160, 2.0, 1.0), pass(2.6, 0.5, "5"), shot(500, 75, 3.25, 0.35)] },
  { sport: "Football", title: "Finishing from crosses", meta: "Main part · 25 min · from the drill library", background: "half",
    players: [p("gk", "B", 500, 92, "GK"), p("d4", "B", 420, 230, "4"), p("d5", "B", 600, 240, "5"),
      p("7", "A", 880, 540, "7"), p("9", "A", 470, 420, "9"), p("10", "A", 640, 470, "10")],
    cones: [[760, 560], [860, 560]], ball: { holder: "7" },
    acts: [dribble("7", 850, 320, 0, 1.3), run("9", 455, 185, 0.8, 1.4), run("10", 630, 215, 1.0, 1.4), run("d4", 440, 205, 1.3, 0.9),
      pass(2.0, 0.6, "9"), run("gk", 470, 92, 2.6, 0.35), shot(560, 34, 2.65, 0.35)] },
  { sport: "Tennis", title: "Serve and volley", meta: "Main part · 15 min · adults", background: "tennis",
    players: [p("s", "A", 112, 385, "S"), p("r", "B", 900, 225, "R")], cones: [[672, 212], [672, 292]], ball: { holder: "s" },
    acts: [shot(650, 250, 0.3, 0.6), run("r", 885, 248, 0.5, 0.4), run("s", 390, 340, 0.6, 1.2), pass(0.9, 0.5, "r"),
      pass(1.5, 0.6, "s"), shot(820, 430, 2.2, 0.5)] },
  { sport: "Volleyball", title: "Reception to attack", meta: "Main part · 20 min · ages 12+", background: "volleyball",
    players: [p("b1", "B", 545, 200), p("b2", "B", 545, 320), p("b3", "B", 545, 440),
      p("5", "A", 240, 210, "5"), p("6", "A", 240, 330, "6"), p("1", "A", 240, 450, "1"), p("4", "A", 380, 190, "4"), p("set", "A", 440, 330, "S"), p("2", "A", 430, 450, "2")],
    ball: { at: [760, 430] },
    acts: [pass(0.2, 0.7, "6"), pass(1.0, 0.6, "set"), run("4", 458, 200, 1.2, 0.8), pass(1.7, 0.5, "4"), run("b1", 520, 205, 1.9, 0.4),
      shot(770, 440, 2.3, 0.3)] },
  { sport: "Handball", title: "2-on-1 fast break", meta: "Warm-up · 10 min · all ages", background: "handball",
    players: [p("x", "B", 820, 250, "X"), p("gk", "B", 945, 320, "GK"), p("7", "A", 300, 320, "7"), p("9", "A", 420, 180, "9"), p("3", "A", 420, 460, "3")],
    ball: { holder: "7" },
    acts: [dribble("7", 480, 300, 0, 1.0), run("9", 640, 190, 0.3, 1.6), run("3", 720, 420, 0.3, 1.8), pass(1.0, 0.5, "9"),
      run("x", 690, 235, 1.2, 0.8), pass(1.9, 0.5, "3"), run("gk", 945, 345, 2.6, 0.3), shot(955, 300, 2.6, 0.3)] },
];

const START = 0.7; // players pop in before the play starts
const HOLD = 1.8;  // pause on the finished play before the next sport
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const prog = (t: number, at: number, dur: number) => ease(Math.min(1, Math.max(0, (t - at) / dur)));
const endOf = (d: Demo) => Math.max(...d.acts.map((a) => a.at + a.dur));

function posAt(d: Demo, id: string, t: number): Pt {
  let pos = d.players.find((x) => x.id === id)!.at;
  for (const a of d.acts) if (a.kind !== "pass" && a.who === id && t > a.at) pos = lerp(pos, a.to, prog(t, a.at, a.dur));
  return pos;
}

/** Ball position plus who holds it, replaying passes up to time t. */
function ballAt(d: Demo, t: number): Pt {
  let holder = d.ball.holder, rest = d.ball.at ?? [0, 0];
  const held = (tt: number): Pt => (holder ? ((q) => [q[0] + 15, q[1] + 15] as Pt)(posAt(d, holder, tt)) : rest);
  for (const a of d.acts) {
    if (a.kind !== "pass" || t <= a.at) continue;
    const from = held(a.at);
    const to = (tt: number): Pt => (a.target ? posAt(d, a.target, tt) : a.to!);
    if (t < a.at + a.dur) return lerp(from, to(t), prog(t, a.at, a.dur));
    if (a.target) holder = a.target; else { holder = undefined; rest = a.to!; }
  }
  return held(t);
}

function wavy(a: Pt, b: Pt) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 2) return "";
  const steps = Math.max(2, Math.floor(len / 18)), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
  let s = `M${a[0]} ${a[1]}`;
  for (let i = 1; i <= steps; i++) {
    const k = i / steps, amp = i === steps ? 0 : i % 2 ? 7 : -7;
    s += ` L${a[0] + (b[0] - a[0]) * k + nx * amp} ${a[1] + (b[1] - a[1]) * k + ny * amp}`;
  }
  return s;
}

function Trails({ d, t }: { d: Demo; t: number }) {
  return (
    <g fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.92}>
      {d.acts.map((a, k) => {
        if (t <= a.at) return null;
        if (a.kind === "pass") {
          const from = ballAt(d, a.at), tip = t < a.at + a.dur ? ballAt(d, t) : ballAt(d, a.at + a.dur - 1e-6);
          return <path key={k} d={`M${from[0]} ${from[1]} L${tip[0]} ${tip[1]}`} markerEnd="url(#arrowhead)" />;
        }
        const from = posAt(d, a.who, a.at), tip = posAt(d, a.who, Math.min(t, a.at + a.dur));
        return a.kind === "dribble"
          ? <path key={k} d={wavy(from, tip)} markerEnd="url(#arrowhead)" />
          : <path key={k} d={`M${from[0]} ${from[1]} L${tip[0]} ${tip[1]}`} strokeDasharray="14 10" markerEnd="url(#arrowhead)" />;
      })}
    </g>
  );
}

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
      if (!paused.current) time += (now - last) / 1000;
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
  return (
    <figure className="hero-board" onMouseEnter={() => (paused.current = true)} onMouseLeave={() => (paused.current = false)}>
      <div className="hb-tabs" role="tablist" aria-label="Example drills by sport">
        {DEMOS.map((x, k) => (
          <button key={x.sport} type="button" role="tab" aria-selected={k === i} className={k === i ? "on" : ""} onClick={() => setI(k)}>
            {x.sport}
          </button>
        ))}
      </div>
      <svg key={d.sport} viewBox={`0 0 ${W} ${H}`} className="diagram" role="img"
        aria-label={`Animated example ${d.sport.toLowerCase()} drill: ${d.title}, ${d.players.length} players`}>
        <Defs />
        <g className="hb-field"><Field bg={d.background} /></g>
        {d.cones?.map(([x, y], k) => (
          <polygon key={k} className="hb-pop" style={{ ["--i" as string]: k }} points={`${x},${y - 16} ${x - 13},${y + 12} ${x + 13},${y + 12}`} fill="#fd7e14" stroke="#fff" strokeWidth={2} />
        ))}
        <Trails d={d} t={play} />
        {d.players.map((pl, k) => {
          const [x, y] = posAt(d, pl.id, play);
          return (
            <g key={pl.id} transform={`translate(${x} ${y})`}>
              <g className="hb-pop" style={{ ["--i" as string]: k }}>
                <circle r={21} fill={TEAM_COLORS[pl.team]} stroke="#fff" strokeWidth={3} />
                {pl.label && <text y={6} textAnchor="middle" fontSize={16} fontWeight={700} fill="#fff">{pl.label}</text>}
              </g>
            </g>
          );
        })}
        <g transform={`translate(${ball[0]} ${ball[1]})`}>
          <g className="hb-pop" style={{ ["--i" as string]: d.players.length }}>
            <circle r={10} fill="#fff" stroke="#111" strokeWidth={2} /><circle r={3.5} fill="#111" />
          </g>
        </g>
      </svg>
      <figcaption>
        <div><b>{d.title}</b><span>{d.meta}</span></div>
        <div className="hb-progress" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(1, t / total)})` }} /></div>
      </figcaption>
    </figure>
  );
}
