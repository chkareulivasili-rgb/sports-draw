import Link from "next/link";
import { notFound } from "next/navigation";
import FamilyPanel from "@/components/FamilyPanel";
import Icon from "@/components/Icon";
import { getTeamAccess } from "@/lib/access";
import { teamTheme } from "@/lib/age";
import { fmtDate, mondayOf, parseYmd, relDay, ymd } from "@/lib/dates";
import { gameDay, gameEvent } from "@/lib/events";
import { Player, Ride, Rsvp } from "@/lib/models";
import { GAME_LEAD_H } from "@/lib/reminders";

export const metadata = { title: "Game day – Sports Draw" };

export default async function GamePage({ params }: { params: Promise<{ id: string; date: string }> }) {
  const { id, date } = await params;
  const { user, team, canEdit } = await getTeamAccess(id);
  const game = await gameDay(id, date);
  if (!game) notFound();
  const event = gameEvent(id, date);
  const [players, rsvps, rides] = await Promise.all([
    Player.find({ teamIds: id }).sort({ lastName: 1 }).lean(),
    Rsvp.find({ event }).lean(),
    Ride.find({ event }).lean(),
  ]);
  const kids = players.filter((p) => String(p.userId) === user.id || p.parentUserIds.map(String).includes(user.id));
  const reply = (p: (typeof players)[number]) => rsvps.find((r) => String(r.playerId) === String(p._id))?.status;
  const names = (st?: string) => players.filter((p) => reply(p) === st).map((p) => `${p.firstName} ${p.lastName[0]}.`);
  const tournament = game.kind === "tournament";
  const week = ymd(mondayOf(parseYmd(date)));

  return (
    <div className={`theme-${teamTheme(players.map((p) => p.birthDate))}`}>
      <div className="page-head">
        <div>
          <div className="crumbs">
            <Link href="/dashboard">Teams</Link> / <Link href={`/teams/${id}?tab=weekly&week=${week}`}>{team.name}</Link> / {tournament ? "Tournament" : "Game"}
          </div>
          <h1>{team.name}{game.opponent && <> {tournament ? "at" : "vs"} {game.opponent}</>}</h1>
          <div className="game-facts">
            <span><Icon name="calendar" size={16} /> {relDay(parseYmd(date))} · {fmtDate(parseYmd(date))}</span>
            {game.time ? <span className="num"><Icon name="clock" size={16} /> Starts {game.time}</span> : <span className="muted">Start time to be announced</span>}
            {game.place && <span><Icon name="pin" size={16} /> {game.place}</span>}
          </div>
          {game.notes && <p className="game-note">{game.notes}</p>}
          {game.time && <p className="muted small">Alarm {GAME_LEAD_H} hours before the start for players and parents who turned alarms on.</p>}
        </div>
      </div>
      <FamilyPanel
        event={event}
        title={tournament ? "Tournament day: who comes and how" : "Game day: who comes and how"}
        location={game.place}
        kids={kids.map((k) => ({ id: String(k._id), name: k.firstName }))}
        rsvps={rsvps.map((r) => ({ playerId: String(r.playerId), status: r.status }))}
        rides={rides.map((r) => ({
          id: String(r._id), kind: r.kind, mine: String(r.userId) === user.id, userName: r.userName ?? "", from: r.from, contact: r.contact, seats: r.seats,
          riders: r.riders.map((x) => ({ playerId: String(x.playerId), name: x.name ?? "" })),
        }))}
        coach={canEdit ? { going: names("yes"), out: names("no"), noReply: names(undefined) } : undefined}
      />
    </div>
  );
}
