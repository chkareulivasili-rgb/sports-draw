import Link from "next/link";
import { redirect } from "next/navigation";
import { DiagramView } from "@/components/Diagram";
import type { Diagram } from "@/components/diagram-types";
import Icon from "@/components/Icon";
import { getCurrentUser } from "@/lib/auth";

// The hero shows the product itself: a drill as coaches draw it on the board.
const HERO: Diagram = {
  background: "half",
  elements: [
    { id: "g", type: "goal", x: 500, y: 40 },
    { id: "k", type: "player", x: 500, y: 92, team: "B", label: "GK" },
    { id: "d1", type: "player", x: 420, y: 230, team: "B", label: "4" },
    { id: "d2", type: "player", x: 600, y: 240, team: "B", label: "5" },
    { id: "a1", type: "player", x: 840, y: 300, team: "A", label: "7" },
    { id: "a2", type: "player", x: 470, y: 420, team: "A", label: "9" },
    { id: "a3", type: "player", x: 640, y: 470, team: "A", label: "10" },
    { id: "b", type: "ball", x: 862, y: 326 },
    { id: "c1", type: "cone", x: 760, y: 560 }, { id: "c2", type: "cone", x: 860, y: 560 },
    { id: "p1", type: "arrow", x: 830, y: 290, x2: 540, y2: 170, style: "pass" },
    { id: "r1", type: "arrow", x: 470, y: 400, x2: 450, y2: 185, style: "run" },
    { id: "r2", type: "arrow", x: 640, y: 450, x2: 630, y2: 205, style: "run" },
    { id: "dr", type: "arrow", x: 880, y: 540, x2: 850, y2: 340, style: "dribble" },
  ],
};

const WEEK = [
  ["Mon", "Ball mastery", true], ["Tue", "", false], ["Wed", "Passing games", true],
  ["Thu", "", false], ["Fri", "Small-sided games", true], ["Sat", "Match day", false], ["Sun", "", false],
] as const;

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-copy">
          <h1>Plan the practice. Draw the drill. Run the draw.</h1>
          <p>
            Sports Draw keeps an academy's whole season in one place: practices with drawn drills, weekly to yearly plans,
            and tournament draws, for kids' teams and adult squads.
          </p>
          <div className="row">
            <Link href="/sign-up" className="btn lg">Create your academy</Link>
            <Link href="/sign-in" className="btn secondary lg">Sign in</Link>
          </div>
        </div>
        <figure className="hero-board">
          <DiagramView diagram={HERO} label="Example drill: finishing from a cross" />
          <figcaption>
            <b>Finishing from crosses</b>
            <span>Main part · 25 min · from the academy drill library</span>
          </figcaption>
        </figure>
      </section>

      <section className="hero-week" aria-label="Example weekly plan">
        {WEEK.map(([d, focus, practice]) => (
          <div key={d} className={`mini-day ${practice ? "has" : ""}`}>
            <b>{d}</b>
            <span>{focus || "Rest"}</span>
            {practice && <span className="mini-chip">17:00 practice</span>}
          </div>
        ))}
      </section>

      <section className="sides">
        <Link href="/sign-up" className="side-card kids">
          <span className="side-age">Ages 6–16</span>
          <h2>Kids</h2>
          <p>Development-first programs. Parents follow their own child's practices, never other children's details.</p>
          <span className="side-go">Start a kids academy <Icon name="right" size={16} /></span>
        </Link>
        <Link href="/sign-up" className="side-card adults">
          <span className="side-age">Ages 17–45</span>
          <h2>Adults</h2>
          <p>Season periodization, practice plans and attendance for adult squads. Players see their own schedule.</p>
          <span className="side-go">Start an adult club <Icon name="right" size={16} /></span>
        </Link>
      </section>

      <section className="features">
        <div><Icon name="calendar" size={22} /><h3>Weekly to yearly</h3><p>A weekly plan, a monthly focus and a 12-month development program per team.</p></div>
        <div><Icon name="pencil" size={22} /><h3>Drill board</h3><p>Fields and courts for 20+ ball sports. Draw, save to the shared library, reuse in any practice.</p></div>
        <div><Icon name="trophy" size={22} /><h3>Tournament draws</h3><p>Seeded group draws, round-robin fixtures and live standings across academies.</p></div>
        <div><Icon name="link" size={22} /><h3>Share links</h3><p>Send parents a read-only schedule link. No account, no player data.</p></div>
      </section>
    </div>
  );
}
