"use client";

import { useEffect, useState } from "react";
import { Defs, Element, Field, describe } from "./Diagram";
import type { Diagram } from "./diagram-types";
import { H, W } from "./diagram-types";

type Demo = { sport: string; title: string; meta: string; diagram: Diagram };

let n = 0;
const P = (team: "A" | "B", x: number, y: number, label?: string) => ({ id: `p${n++}`, type: "player" as const, team, x, y, label });
const ball = (x: number, y: number) => ({ id: `b${n++}`, type: "ball" as const, x, y });
const cone = (x: number, y: number) => ({ id: `c${n++}`, type: "cone" as const, x, y });
const arrow = (style: "run" | "pass" | "dribble", x: number, y: number, x2: number, y2: number) => ({ id: `a${n++}`, type: "arrow" as const, style, x, y, x2, y2 });

// Players first, arrows last: the entrance animation follows this order.
const DEMOS: Demo[] = [
  { sport: "Basketball", title: "Pick and roll", meta: "Main part · 20 min · ages 14+", diagram: { background: "basketball-half", elements: [
    P("B", 500, 420, "X"), P("B", 565, 285, "X"), P("B", 230, 215, "X"), P("B", 770, 225, "X"),
    P("A", 500, 480, "1"), P("A", 610, 330, "5"), P("A", 190, 170, "2"), P("A", 820, 190, "3"), P("A", 330, 300, "4"), ball(523, 496),
    arrow("dribble", 520, 462, 690, 365), arrow("run", 600, 312, 525, 150), arrow("pass", 700, 350, 545, 165),
  ] } },
  { sport: "Football", title: "Finishing from crosses", meta: "Main part · 25 min · from the drill library", diagram: { background: "half", elements: [
    { id: "g", type: "goal", x: 500, y: 40 }, P("B", 500, 92, "GK"), P("B", 420, 230, "4"), P("B", 600, 240, "5"),
    P("A", 840, 300, "7"), P("A", 470, 420, "9"), P("A", 640, 470, "10"), ball(862, 326), cone(760, 560), cone(860, 560),
    arrow("dribble", 880, 540, 850, 340), arrow("pass", 830, 290, 540, 170), arrow("run", 470, 400, 450, 185), arrow("run", 640, 450, 630, 205),
  ] } },
  { sport: "Tennis", title: "Serve and volley", meta: "Main part · 15 min · adults", diagram: { background: "tennis", elements: [
    P("A", 112, 385, "S"), P("B", 900, 225, "R"), ball(132, 368), cone(672, 212), cone(672, 292),
    arrow("pass", 140, 365, 650, 250), arrow("run", 125, 400, 390, 340), arrow("pass", 885, 240, 430, 330),
  ] } },
  { sport: "Volleyball", title: "Reception to attack", meta: "Main part · 20 min · ages 12+", diagram: { background: "volleyball", elements: [
    P("B", 545, 200), P("B", 545, 320), P("B", 545, 440),
    P("A", 240, 210, "5"), P("A", 240, 330, "6"), P("A", 240, 450, "1"), P("A", 380, 190, "4"), P("A", 440, 330, "S"), P("A", 430, 450, "2"), ball(262, 318),
    arrow("pass", 255, 330, 425, 335), arrow("pass", 445, 315, 470, 205), arrow("run", 385, 210, 455, 200), arrow("pass", 480, 195, 760, 430),
  ] } },
  { sport: "Handball", title: "2-on-1 fast break", meta: "Warm-up · 10 min · all ages", diagram: { background: "handball", elements: [
    P("B", 820, 250, "X"), P("B", 945, 320, "GK"),
    P("A", 300, 320, "7"), P("A", 420, 180, "9"), P("A", 420, 460, "3"), ball(322, 306),
    arrow("pass", 315, 305, 600, 205), arrow("run", 430, 175, 610, 190), arrow("run", 430, 455, 720, 420), arrow("pass", 625, 200, 715, 400),
  ] } },
];

export default function HeroBoard() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((x) => (x + 1) % DEMOS.length), 6500);
    return () => clearTimeout(t);
  }, [i, paused]);

  const d = DEMOS[i];
  return (
    <figure className="hero-board" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)}>
      <div className="hb-tabs" role="tablist" aria-label="Example drills by sport">
        {DEMOS.map((x, k) => (
          <button key={x.sport} type="button" role="tab" aria-selected={k === i} className={k === i ? "on" : ""} onClick={() => setI(k)}>
            {x.sport}
          </button>
        ))}
      </div>
      <svg key={d.sport} viewBox={`0 0 ${W} ${H}`} className="diagram" role="img" aria-label={`Example ${d.sport.toLowerCase()} drill, ${d.title}: ${describe(d.diagram)}`}>
        <Defs />
        <g className="hb-field"><Field bg={d.diagram.background} /></g>
        {d.diagram.elements.map((el, k) => (
          <g key={el.id} className={`hb-el ${el.type === "arrow" ? "hb-arrow" : ""}`} style={{ ["--i" as string]: k }}>
            <Element el={el} />
          </g>
        ))}
      </svg>
      <figcaption>
        <div><b>{d.title}</b><span>{d.meta}</span></div>
        <div className="hb-progress" aria-hidden="true"><span key={`${i}-${paused}`} className={paused ? "" : "run"} /></div>
      </figcaption>
    </figure>
  );
}
