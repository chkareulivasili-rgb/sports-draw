import Link from "next/link";
import { notFound } from "next/navigation";
import { gameEvents, MonthCalendar, WeekGrid, YearView } from "@/components/PlanViews";
import { sportProfile } from "@/lib/sports";
import { teamTheme } from "@/lib/age";
import { dbConnect } from "@/lib/db";
import { addDays, fmtDate, mondayOf, monthLabel, ym, ymd } from "@/lib/dates";
import { MonthlyPlan, Player, Practice, Team, WeeklyPlan, YearlyProgram } from "@/lib/models";

/** Public read-only team schedule. No player personal data is shown. */
export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await dbConnect();
  const team = await Team.findOne({ shareToken: token }).lean();
  if (!team || !token) notFound();
  const start = mondayOf(new Date());
  const month = ym(new Date());
  const [y, m] = month.split("-").map(Number);
  const [players, weekly, monthly, yearly, weekPractices, monthPractices, monthWeeks] = await Promise.all([
    Player.find({ teamIds: team._id }, { birthDate: 1 }).lean(),
    WeeklyPlan.findOne({ teamId: team._id, weekStart: ymd(start) }).lean(),
    MonthlyPlan.findOne({ teamId: team._id, month }).lean(),
    YearlyProgram.findOne({ teamId: team._id, season: String(y) }).lean(),
    Practice.find({ teamId: team._id, date: { $gte: start, $lt: addDays(start, 7) } }).lean(),
    Practice.find({ teamId: team._id, date: { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) } }).lean(),
    WeeklyPlan.find({ teamId: team._id, weekStart: { $gte: ymd(addDays(new Date(y, m - 1, 1), -6)), $lt: ymd(new Date(y, m, 1)) } }).lean(),
  ]);
  const sport = sportProfile(team.sport);
  const events = gameEvents(monthWeeks.map((w) => ({ weekStart: w.weekStart, days: w.days })));
  const theme = teamTheme(players.map((p) => p.birthDate));
  const teamId = String(team._id);

  return (
    <div className={`theme-${theme} shared`}>
      <div className="page-head">
        <div>
          <div className="crumbs">Shared schedule · read-only</div>
          <h1><span className="team-dot" style={{ background: team.color }} /> {team.name}</h1>
          <div className="muted">{team.sport}{team.season ? ` · Season ${team.season}` : ""}</div>
        </div>
        <Link href="/sign-up" className="btn secondary no-print">Get your own account</Link>
      </div>
      <h2>This week · {fmtDate(start)}</h2>
      <WeekGrid weekStart={ymd(start)} days={weekly?.days ?? []} practices={weekPractices} teamId={teamId} edit={false} link={false} sport={sport} />
      <h2 className="section">{monthLabel(month)}</h2>
      <div className="month-layout">
        <MonthCalendar month={month} practices={monthPractices} teamId={teamId} link={false} sport={sport} events={events} />
        <div className="card">
          <h3>Monthly plan</h3>
          {monthly ? (
            <>
              <p><b>Focus:</b> {monthly.focus}</p>
              <ul>{monthly.goals.map((g) => <li key={g}>{g}</li>)}</ul>
              <p className="muted">{monthly.notes}</p>
            </>
          ) : <p className="muted">Not published yet.</p>}
        </div>
      </div>
      <h2 className="section">Development program {y}</h2>
      <YearView months={yearly?.months.map((mo) => ({ month: mo.month ?? 0, theme: mo.theme, goals: mo.goals, keySkills: mo.keySkills })) ?? []} edit={false} sport={sport} />
    </div>
  );
}
