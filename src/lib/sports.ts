/* Per-sport schedule profiles: each sport gets its own look (court, colors, layout style), its own session
   names, and its own season shape. Days are tagged by distance to the game (GD-2, GD-1, Game day, GD+1),
   the convention coaches use to plan load across the week. */

export type DayKind = "training" | "game" | "tournament" | "recovery" | "fitness" | "video" | "shootaround" | "off";
export type Style = "pitch" | "court" | "net" | "racket" | "diamond" | "pool" | "oval";

export type SportProfile = {
  key: string;
  name: string;
  field: string;      // field id from components/fields.tsx, drawn in the schedule banner
  style: Style;       // layout flavour of the week view
  accent: string;     // fills (game day card, bars)
  ink: string;        // text on light backgrounds, ≥4.5:1 on white
  soft: string;       // light tint
  kinds: { id: DayKind; label: string }[];
  phases: { from: number; to: number; label: string; tone: "pre" | "in" | "off" | "break" }[]; // months 1–12, wraps
  tip: string;        // one planning hint shown with the week
};

const base = (game = "Game day") => ({
  training: "Training", game, tournament: "Tournament", recovery: "Recovery", fitness: "Fitness", video: "Video & tactics", shootaround: "Shootaround", off: "Day off",
});
const kinds = (ids: DayKind[], labels: Partial<Record<DayKind, string>> = {}) => {
  const all = { ...base(), ...labels };
  return ids.map((id) => ({ id, label: all[id] }));
};

const FOOTBALL_SEASON = [
  { from: 7, to: 7, label: "Pre-season", tone: "pre" as const },
  { from: 8, to: 11, label: "First half of season", tone: "in" as const },
  { from: 12, to: 1, label: "Winter break", tone: "break" as const },
  { from: 2, to: 5, label: "Second half of season", tone: "in" as const },
  { from: 6, to: 6, label: "Off-season", tone: "off" as const },
];
const INDOOR_SEASON = [
  { from: 9, to: 9, label: "Pre-season", tone: "pre" as const },
  { from: 10, to: 12, label: "Regular season", tone: "in" as const },
  { from: 1, to: 3, label: "Regular season", tone: "in" as const },
  { from: 4, to: 5, label: "Playoffs", tone: "in" as const },
  { from: 6, to: 8, label: "Off-season", tone: "off" as const },
];

export const SPORTS: SportProfile[] = [
  { key: "football", name: "Football", field: "full", style: "pitch", accent: "#1f7a43", ink: "#16613a", soft: "#e3f2e8",
    kinds: kinds(["training", "game", "recovery", "fitness", "video", "tournament", "off"]),
    phases: FOOTBALL_SEASON, tip: "Keep GD-1 short and sharp (about 45 min). GD+1 is recovery." },
  { key: "futsal", name: "Futsal", field: "futsal", style: "court", accent: "#1c64c4", ink: "#1a56a8", soft: "#e6effb",
    kinds: kinds(["training", "game", "recovery", "fitness", "video", "tournament", "off"]),
    phases: INDOOR_SEASON, tip: "Short, high-tempo sessions. Taper on GD-1." },
  { key: "basketball", name: "Basketball", field: "court", style: "court", accent: "#d9480f", ink: "#b33c0c", soft: "#fdeee5",
    kinds: kinds(["training", "shootaround", "game", "recovery", "fitness", "video", "off"], { training: "Practice", fitness: "Weights", video: "Film session" }),
    phases: INDOOR_SEASON, tip: "Shootaround the morning of the game. Film session on GD+1." },
  { key: "volleyball", name: "Volleyball", field: "volleyball", style: "net", accent: "#1c58c7", ink: "#1a4fb0", soft: "#e8eefc",
    kinds: kinds(["training", "game", "tournament", "recovery", "fitness", "video", "off"], { training: "Practice", fitness: "Jump & strength" }),
    phases: INDOOR_SEASON, tip: "Limit jump volume on GD-1. Tournament weekends need a day off after." },
  { key: "beach", name: "Beach volleyball", field: "beach-volleyball", style: "net", accent: "#c2410c", ink: "#a3370a", soft: "#fdf0e6",
    kinds: kinds(["training", "game", "tournament", "recovery", "fitness", "off"], { training: "Sand session" }),
    phases: [{ from: 3, to: 4, label: "Pre-season", tone: "pre" }, { from: 5, to: 9, label: "Tour season", tone: "in" }, { from: 10, to: 2, label: "Off-season", tone: "off" }],
    tip: "Tournaments run over several days: plan the week around them." },
  { key: "handball", name: "Handball", field: "handball", style: "court", accent: "#0b7285", ink: "#0a6577", soft: "#e3f4f7",
    kinds: kinds(["training", "game", "recovery", "fitness", "video", "off"]),
    phases: INDOOR_SEASON, tip: "Throwing load drops on GD-1. Recovery swim or bike on GD+1." },
  { key: "tennis", name: "Tennis", field: "tennis", style: "racket", accent: "#4d7c0f", ink: "#3f6a0b", soft: "#eef6e1",
    kinds: kinds(["training", "game", "tournament", "fitness", "recovery", "off"], { training: "Hitting session", game: "Game day" }),
    phases: [{ from: 1, to: 2, label: "Base training", tone: "pre" }, { from: 3, to: 10, label: "Tournament season", tone: "in" }, { from: 11, to: 12, label: "Off-season", tone: "off" }],
    tip: "Tournament weeks: short hitting, lots of rest. Build fitness between events." },
  { key: "padel", name: "Padel", field: "padel", style: "racket", accent: "#1d5fa8", ink: "#1a5493", soft: "#e7eff9",
    kinds: kinds(["training", "game", "tournament", "fitness", "recovery", "off"], { training: "Court session" }),
    phases: [{ from: 1, to: 2, label: "Base training", tone: "pre" }, { from: 3, to: 11, label: "Tournament season", tone: "in" }, { from: 12, to: 12, label: "Off-season", tone: "off" }],
    tip: "Pair work: plan sessions with both partners in mind." },
  { key: "pickleball", name: "Pickleball", field: "pickleball", style: "racket", accent: "#1d5fa8", ink: "#1a5493", soft: "#e7eff9",
    kinds: kinds(["training", "game", "tournament", "fitness", "off"], { training: "Drill session" }),
    phases: [{ from: 1, to: 12, label: "Year-round play", tone: "in" }], tip: "Mix drills and open play every week." },
  { key: "rugby", name: "Rugby", field: "rugby", style: "pitch", accent: "#8a1c2b", ink: "#8a1c2b", soft: "#f8e7ea",
    kinds: kinds(["training", "game", "recovery", "fitness", "video", "off"], { fitness: "Gym / contact prep" }),
    phases: [{ from: 7, to: 8, label: "Pre-season", tone: "pre" }, { from: 9, to: 12, label: "Season", tone: "in" }, { from: 1, to: 5, label: "Season", tone: "in" }, { from: 6, to: 6, label: "Off-season", tone: "off" }],
    tip: "Contact load early in the week. No contact on GD-1." },
  { key: "american-football", name: "American football", field: "american-football", style: "pitch", accent: "#7c2d12", ink: "#7c2d12", soft: "#f8ebe4",
    kinds: kinds(["training", "game", "recovery", "fitness", "video", "off"], { training: "Practice", video: "Film session" }),
    phases: [{ from: 6, to: 7, label: "Summer camp", tone: "pre" }, { from: 8, to: 11, label: "Season", tone: "in" }, { from: 12, to: 1, label: "Playoffs", tone: "in" }, { from: 2, to: 5, label: "Off-season", tone: "off" }],
    tip: "Film on GD+1, install early week, walkthrough on GD-1." },
  { key: "hockey", name: "Field hockey", field: "field-hockey", style: "pitch", accent: "#1864ab", ink: "#155a99", soft: "#e6f0fa",
    kinds: kinds(["training", "game", "recovery", "fitness", "video", "off"]),
    phases: FOOTBALL_SEASON, tip: "Short-corner practice on GD-2. Light on GD-1." },
  { key: "floorball", name: "Floorball", field: "floorball", style: "court", accent: "#1864ab", ink: "#155a99", soft: "#e6f0fa",
    kinds: kinds(["training", "game", "recovery", "fitness", "off"]), phases: INDOOR_SEASON, tip: "High intensity, short shifts: keep sessions sharp." },
  { key: "lacrosse", name: "Lacrosse", field: "lacrosse", style: "pitch", accent: "#5f3dc4", ink: "#5434b0", soft: "#efeafc",
    kinds: kinds(["training", "game", "recovery", "fitness", "video", "off"], { training: "Practice" }),
    phases: [{ from: 1, to: 2, label: "Pre-season", tone: "pre" }, { from: 3, to: 6, label: "Season", tone: "in" }, { from: 7, to: 12, label: "Off-season", tone: "off" }],
    tip: "Wall-ball every day; full contact early in the week." },
  { key: "gaelic", name: "Gaelic games", field: "gaelic", style: "pitch", accent: "#2b8a3e", ink: "#237032", soft: "#e6f4e9",
    kinds: kinds(["training", "game", "recovery", "fitness", "off"]),
    phases: [{ from: 1, to: 2, label: "Pre-season", tone: "pre" }, { from: 3, to: 9, label: "Championship", tone: "in" }, { from: 10, to: 12, label: "Off-season", tone: "off" }],
    tip: "Two field sessions and one gym session in a game week." },
  { key: "aussie", name: "Australian rules", field: "aussie-rules", style: "oval", accent: "#a61e4d", ink: "#a61e4d", soft: "#fbe7ee",
    kinds: kinds(["training", "game", "recovery", "fitness", "video", "off"]),
    phases: [{ from: 11, to: 2, label: "Pre-season", tone: "pre" }, { from: 3, to: 9, label: "Season", tone: "in" }, { from: 10, to: 10, label: "Off-season", tone: "off" }],
    tip: "Main session GD-3, captain's run GD-1." },
  { key: "baseball", name: "Baseball / softball", field: "baseball", style: "diamond", accent: "#a61e4d", ink: "#a61e4d", soft: "#fbe7ee",
    kinds: kinds(["training", "game", "fitness", "video", "recovery", "off"], { training: "Practice", fitness: "Conditioning" }),
    phases: [{ from: 2, to: 3, label: "Spring training", tone: "pre" }, { from: 4, to: 9, label: "Season", tone: "in" }, { from: 10, to: 1, label: "Off-season", tone: "off" }],
    tip: "Track pitch counts across game days." },
  { key: "cricket", name: "Cricket", field: "cricket", style: "oval", accent: "#2b6a8f", ink: "#245a79", soft: "#e6f0f6",
    kinds: kinds(["training", "game", "fitness", "recovery", "off"], { training: "Nets" }),
    phases: [{ from: 3, to: 4, label: "Pre-season nets", tone: "pre" }, { from: 5, to: 9, label: "Season", tone: "in" }, { from: 10, to: 2, label: "Off-season", tone: "off" }],
    tip: "Watch bowling workloads in game weeks." },
  { key: "water-polo", name: "Water polo", field: "water-polo", style: "pool", accent: "#0c8599", ink: "#0a6f80", soft: "#e2f5f8",
    kinds: kinds(["training", "game", "fitness", "recovery", "off"], { training: "Pool session", fitness: "Dryland" }),
    phases: INDOOR_SEASON, tip: "Dryland strength early week, sprint swims on GD-2." },
  { key: "netball", name: "Netball", field: "netball", style: "court", accent: "#862e9c", ink: "#7a2a8f", soft: "#f5e8f8",
    kinds: kinds(["training", "game", "recovery", "fitness", "off"]),
    phases: [{ from: 1, to: 2, label: "Pre-season", tone: "pre" }, { from: 3, to: 9, label: "Season", tone: "in" }, { from: 10, to: 12, label: "Off-season", tone: "off" }],
    tip: "Landing and agility work early week; light shooting on GD-1." },
];

const GENERIC: SportProfile = {
  key: "generic", name: "Sport", field: "blank", style: "pitch", accent: "#495057", ink: "#3d444b", soft: "#eef0f2",
  kinds: kinds(["training", "game", "recovery", "fitness", "off"]),
  phases: FOOTBALL_SEASON, tip: "Plan lighter days next to game days.",
};

// Free-text team sport → profile. Order matters: more specific words first.
const MATCH: [RegExp, string][] = [
  [/beach/i, "beach"], [/futsal|indoor soccer/i, "futsal"], [/american|gridiron/i, "american-football"], [/aussie|afl|australian/i, "aussie"],
  [/gaelic|hurling|camogie/i, "gaelic"], [/rugby/i, "rugby"], [/water ?polo/i, "water-polo"], [/floorball|unihockey/i, "floorball"],
  [/hockey/i, "hockey"], [/lacrosse/i, "lacrosse"], [/basket/i, "basketball"], [/volley/i, "volleyball"], [/handball/i, "handball"],
  [/padel/i, "padel"], [/pickle/i, "pickleball"], [/tennis/i, "tennis"], [/baseball|softball/i, "baseball"], [/cricket/i, "cricket"],
  [/netball/i, "netball"], [/football|soccer/i, "football"],
];

export function sportProfile(sport?: string | null): SportProfile {
  const key = MATCH.find(([re]) => re.test(sport ?? ""))?.[1];
  return SPORTS.find((s) => s.key === key) ?? { ...GENERIC, name: sport || GENERIC.name };
}

export const kindLabel = (p: SportProfile, k?: string | null) => p.kinds.find((x) => x.id === k)?.label ?? base()[k as DayKind] ?? "";
export const isGame = (k?: string | null) => k === "game" || k === "tournament";

/** GD tag for each day of a week (index 0–6) from the nearest game day in that week; "" if none. */
export function gameTags(kindsByDay: (string | null | undefined)[]): string[] {
  const games = kindsByDay.map((k, i) => (isGame(k) ? i : -1)).filter((i) => i >= 0);
  return kindsByDay.map((_, i) => {
    if (!games.length) return "";
    const nearest = games.reduce((a, g) => (Math.abs(g - i) < Math.abs(a - i) || (Math.abs(g - i) === Math.abs(a - i) && g > i) ? g : a));
    const d = i - nearest;
    return d === 0 ? "Game day" : `GD${d > 0 ? "+" : "−"}${Math.abs(d)}`;
  });
}

/** Suggested load 0–3 when the coach hasn't set one: lighter next to games, off on days off. */
export function suggestedLoad(kind: string | null | undefined, tag: string): number {
  if (kind === "off") return 0;
  if (isGame(kind)) return 3;
  if (kind === "recovery" || kind === "video" || kind === "shootaround") return 1;
  if (tag === "GD−1" || tag === "GD+1") return 1;
  return 2;
}

export function phaseOf(p: SportProfile, month: number) {
  return p.phases.find((ph) => (ph.from <= ph.to ? month >= ph.from && month <= ph.to : month >= ph.from || month <= ph.to));
}
