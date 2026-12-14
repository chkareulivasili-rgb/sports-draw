import { randomInt } from "crypto";

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random draw into groups. Teams from the same pot go to different groups where possible. */
export function drawGroups(teamIds: string[], groupCount: number, pots?: string[][]) {
  const groups: string[][] = Array.from({ length: groupCount }, () => []);
  const order = pots && pots.length ? pots.flatMap((p) => shuffle(p)) : shuffle(teamIds);
  order.forEach((id, i) => groups[i % groupCount].push(id));
  return groups.map((ids, i) => ({ name: `Group ${String.fromCharCode(65 + i)}`, teamIds: ids }));
}

/** Round-robin fixtures (circle method). Every team plays every other team once. */
export function roundRobin(teamIds: string[]) {
  const teams: (string | null)[] = [...teamIds];
  if (teams.length % 2) teams.push(null);
  const n = teams.length;
  const rounds: { round: number; home: string; away: string }[] = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = teams[i];
      const b = teams[n - 1 - i];
      if (a && b) rounds.push({ round: r + 1, home: r % 2 ? b : a, away: r % 2 ? a : b });
    }
    teams.splice(1, 0, teams.pop()!);
  }
  return rounds;
}

export type Row = { teamId: string; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number };

export function standings(
  teamIds: string[],
  fixtures: { homeTeamId?: unknown; awayTeamId?: unknown; homeScore?: number | null; awayScore?: number | null }[],
) {
  const rows = new Map<string, Row>(
    teamIds.map((id) => [id, { teamId: id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]),
  );
  for (const f of fixtures) {
    if (f.homeScore == null || f.awayScore == null) continue;
    const h = rows.get(String(f.homeTeamId));
    const a = rows.get(String(f.awayTeamId));
    if (!h || !a) continue;
    h.p++; a.p++;
    h.gf += f.homeScore; h.ga += f.awayScore;
    a.gf += f.awayScore; a.ga += f.homeScore;
    if (f.homeScore > f.awayScore) { h.w++; a.l++; h.pts += 3; }
    else if (f.homeScore < f.awayScore) { a.w++; h.l++; a.pts += 3; }
    else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  return [...rows.values()].sort(
    (x, y) => y.pts - x.pts || y.gf - y.ga - (x.gf - x.ga) || y.gf - x.gf,
  );
}
