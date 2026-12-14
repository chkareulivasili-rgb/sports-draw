import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <>
      <section className="hero">
        <h1>Plan every practice. Grow every athlete.</h1>
        <p>
          Sports Draw helps coaches and academies build weekly, monthly and yearly training programs,
          draw drills, and run tournament draws, for kids and adults.
        </p>
        <div className="row" style={{ justifyContent: "center", marginTop: "1.2rem" }}>
          <Link href="/sign-up" className="btn">Create your academy</Link>
          <Link href="/sign-in" className="btn secondary">Sign in</Link>
        </div>
      </section>

      <section className="split">
        <div id="kids" className="split-card kids">
          <div className="emoji">🧒</div>
          <div className="ages">Ages 6–16</div>
          <h2>Kids</h2>
          <p>Fun, development-first programs. Parents follow their child's schedule and plans.</p>
        </div>
        <div id="adults" className="split-card adults">
          <div className="emoji">🏃</div>
          <div className="ages">Ages 17–45</div>
          <h2>Adults</h2>
          <p>Performance-focused periodization, practice plans and attendance for adult squads.</p>
        </div>
      </section>

      <section className="features">
        <div className="card"><h3>📅 Schedules</h3><p>Weekly and monthly plans, plus a 12-month development program.</p></div>
        <div className="card"><h3>✏️ Drill board</h3><p>Draw drills on a pitch or court and reuse them across the academy.</p></div>
        <div className="card"><h3>🏆 Tournament draw</h3><p>Random group draws, round-robin fixtures and live standings.</p></div>
        <div className="card"><h3>🔗 Share links</h3><p>Send parents a read-only schedule link, no account needed.</p></div>
      </section>
    </>
  );
}
