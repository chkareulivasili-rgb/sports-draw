import Link from "next/link";
import { redirect } from "next/navigation";
import HeroBoard from "@/components/HeroBoard";
import Icon from "@/components/Icon";
import { getCurrentUser } from "@/lib/auth";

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
          <h1>Plan the practice. Draw the drill. Play your game.</h1>
          <p>
            Sports Draw keeps an academy's whole season in one place: practices with drawn drills, weekly to yearly plans,
            and tournament draws, for kids' teams and adult squads.
          </p>
          <div className="row">
            <Link href="/sign-up" className="btn lg">Create your academy</Link>
            <Link href="/sign-in" className="btn secondary lg">Sign in</Link>
          </div>
        </div>
        <HeroBoard />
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
