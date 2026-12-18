/**
 * Demo data for local development. Loaded automatically into the in-memory
 * database when MONGODB_URI is not set. Never runs against a real database.
 *
 * Demo accounts (all use the password DEMO_PASSWORD below); the sign-in page
 * also shows one-click demo buttons while in demo mode:
 *   admin@demo.test   – Nino, admin of Tbilisi Stars Academy (coaches U10 + Seniors)
 *   coach@demo.test   – Giorgi, coach at Tbilisi Stars (U14 + U17/U19)
 *   parent@demo.test  – Tamar, parent of Luka (U10) and Mariam (U14)
 *   player@demo.test  – Davit, adult player in the Senior Squad
 *   batumi@demo.test  – Levan, admin of Batumi United (other academy)
 */
import { hashPassword } from "./auth";
import { addDays, mondayOf, ym, ymd } from "./dates";
import { roundRobin } from "./tournament";
import {
  Academy, Drill, Membership, MonthlyPlan, Player, Practice, Team, Tournament, User,
  WeeklyPlan, YearlyProgram,
} from "./models";

export const DEMO_PASSWORD = "demo1234";

const today = new Date();
today.setHours(0, 0, 0, 0);

function birth(age: number, monthOffset = 0) {
  return new Date(today.getFullYear() - age, (today.getMonth() + 6 + monthOffset) % 12, 10);
}

const FIRST = ["Luka", "Nika", "Saba", "Giorgi", "Data", "Lasha", "Irakli", "Sandro", "Dachi", "Tornike", "Beka", "Levan", "Mariam", "Ana", "Elene", "Nino", "Salome", "Tekle"];
const LAST = ["Beridze", "Kapanadze", "Gelashvili", "Lomidze", "Tsiklauri", "Maisuradze", "Kiknadze", "Abashidze", "Dolidze", "Chikovani", "Jgerenaia", "Mchedlidze"];

let uid = 0;
const el = (o: Record<string, unknown>) => ({ id: `e${++uid}`, ...o });

const DRILLS = [
  {
    title: "Rondo 4v1",
    description: "Four players keep the ball from one defender inside a square. Two touches max.",
    tags: ["warm-up", "passing", "kids"],
    diagram: {
      background: "blank",
      elements: [
        el({ type: "cone", x: 350, y: 170 }), el({ type: "cone", x: 650, y: 170 }),
        el({ type: "cone", x: 350, y: 470 }), el({ type: "cone", x: 650, y: 470 }),
        el({ type: "player", x: 500, y: 170, team: "A", label: "1" }),
        el({ type: "player", x: 650, y: 320, team: "A", label: "2" }),
        el({ type: "player", x: 500, y: 470, team: "A", label: "3" }),
        el({ type: "player", x: 350, y: 320, team: "A", label: "4" }),
        el({ type: "player", x: 500, y: 320, team: "B", label: "D" }),
        el({ type: "ball", x: 520, y: 195 }),
        el({ type: "arrow", x: 510, y: 185, x2: 635, y2: 305, style: "pass" }),
        el({ type: "arrow", x: 640, y: 335, x2: 515, y2: 455, style: "pass" }),
      ],
    },
  },
  {
    title: "Dribbling gates",
    description: "Pairs of cones form gates. Dribble through as many gates as possible in 60 seconds.",
    tags: ["dribbling", "kids", "fun"],
    diagram: {
      background: "half",
      elements: [
        ...[[250, 200], [450, 140], [700, 220], [300, 440], [560, 380], [760, 470]].flatMap(([x, y]) => [
          el({ type: "cone", x, y }), el({ type: "cone", x: x + 50, y }),
        ]),
        el({ type: "player", x: 150, y: 320, team: "A", label: "1" }),
        el({ type: "ball", x: 175, y: 340 }),
        el({ type: "arrow", x: 170, y: 310, x2: 270, y2: 205, style: "dribble" }),
        el({ type: "arrow", x: 285, y: 200, x2: 470, y2: 150, style: "dribble" }),
        el({ type: "text", x: 500, y: 600, text: "60 sec – count your gates!" }),
      ],
    },
  },
  {
    title: "Finishing from crosses",
    description: "Winger crosses, two attackers attack near and far post.",
    tags: ["finishing", "attacking", "adults"],
    diagram: {
      background: "half",
      elements: [
        el({ type: "goal", x: 500, y: 40 }),
        el({ type: "player", x: 850, y: 260, team: "A", label: "7" }),
        el({ type: "player", x: 450, y: 380, team: "A", label: "9" }),
        el({ type: "player", x: 600, y: 420, team: "A", label: "10" }),
        el({ type: "player", x: 500, y: 90, team: "B", label: "GK" }),
        el({ type: "ball", x: 870, y: 285 }),
        el({ type: "arrow", x: 840, y: 270, x2: 520, y2: 170, style: "pass" }),
        el({ type: "arrow", x: 455, y: 365, x2: 440, y2: 170, style: "run" }),
        el({ type: "arrow", x: 600, y: 405, x2: 610, y2: 200, style: "run" }),
      ],
    },
  },
  {
    title: "3v2 counter-attack",
    description: "Three attackers break against two defenders; finish within 10 seconds.",
    tags: ["transition", "tactics", "adults"],
    diagram: {
      background: "full",
      elements: [
        el({ type: "goal", x: 960, y: 320 }),
        el({ type: "player", x: 420, y: 200, team: "A", label: "7" }),
        el({ type: "player", x: 400, y: 320, team: "A", label: "10" }),
        el({ type: "player", x: 420, y: 450, team: "A", label: "11" }),
        el({ type: "player", x: 720, y: 270, team: "B", label: "4" }),
        el({ type: "player", x: 720, y: 380, team: "B", label: "5" }),
        el({ type: "ball", x: 425, y: 340 }),
        el({ type: "arrow", x: 415, y: 330, x2: 600, y2: 330, style: "dribble" }),
        el({ type: "arrow", x: 430, y: 190, x2: 820, y2: 160, style: "run" }),
        el({ type: "arrow", x: 430, y: 460, x2: 820, y2: 490, style: "run" }),
      ],
    },
  },
  {
    title: "Coordination ladder + sprint",
    description: "Agility ladder footwork, then a 10 m sprint to the cone.",
    tags: ["coordination", "warm-up", "kids"],
    diagram: {
      background: "blank",
      elements: [
        ...Array.from({ length: 7 }, (_, i) => el({ type: "line", x: 200 + i * 50, y: 280, x2: 200 + i * 50, y2: 360 })),
        el({ type: "line", x: 200, y: 280, x2: 500, y2: 280 }),
        el({ type: "line", x: 200, y: 360, x2: 500, y2: 360 }),
        el({ type: "cone", x: 800, y: 320 }),
        el({ type: "player", x: 120, y: 320, team: "A", label: "1" }),
        el({ type: "arrow", x: 520, y: 320, x2: 780, y2: 320, style: "run" }),
        el({ type: "text", x: 650, y: 290, text: "10 m sprint" }),
      ],
    },
  },
];

const KIDS_YEAR = [
  ["Ball mastery", ["Comfort with both feet"], ["Dribbling", "Turns"]],
  ["Passing basics", ["Accurate short passes"], ["Inside-foot pass", "Receiving"]],
  ["1v1 courage", ["Take on defenders"], ["Feints", "Change of pace"]],
  ["Small-sided games", ["Decision making"], ["Scanning", "Support angles"]],
  ["Shooting fun", ["Shoot with confidence"], ["Laces shot", "Placement"]],
  ["Spring festival", ["Play, enjoy, compete"], ["Teamwork"]],
  ["Summer camp", ["Multi-sport coordination"], ["Agility", "Balance"]],
  ["Rest & free play", ["Recovery"], ["Free play"]],
  ["Back to basics", ["Refresh technique"], ["First touch", "Passing"]],
  ["Defending together", ["Press as a group"], ["Body shape", "Cover"]],
  ["Positions & roles", ["Understand positions"], ["Width", "Depth"]],
  ["Winter tournament", ["Apply skills in games"], ["Fair play", "Teamwork"]],
] as const;

const ADULT_YEAR = [
  ["Pre-season: aerobic base", ["Build endurance"], ["Long runs", "Mobility"]],
  ["Pre-season: strength", ["Injury prevention"], ["Strength circuits", "Core"]],
  ["Competition: build-up play", ["Play out from the back"], ["Rondos", "Positional play"]],
  ["Competition: pressing", ["High press triggers"], ["Pressing", "Compactness"]],
  ["Competition: transitions", ["Fast counter-attacks"], ["Transitions", "Finishing"]],
  ["Competition: set pieces", ["Score from set pieces"], ["Corners", "Free kicks"]],
  ["Transition period", ["Active recovery"], ["Light cardio", "Mobility"]],
  ["Pre-season 2: fitness", ["Return to load"], ["Intervals", "Speed"]],
  ["Competition: possession", ["Control the tempo"], ["Possession games"]],
  ["Competition: defending", ["Solid back line"], ["Defensive shape"]],
  ["Competition: finishing", ["Convert chances"], ["Finishing", "Crosses"]],
  ["Winter break", ["Recovery & review"], ["Video review", "Mobility"]],
] as const;

const BASKETBALL_YEAR = [
  ["Ball handling", ["Dribble with both hands"], ["Crossover", "Protect the ball"]],
  ["Layups & finishing", ["Finish with either hand"], ["Layups", "Footwork"]],
  ["Shooting form", ["Consistent shot"], ["BEEF form", "Free throws"]],
  ["Man-to-man defense", ["Stay in front"], ["Stance", "Closeouts"]],
  ["Pick and roll", ["Read the screen"], ["Screening", "Roll timing"]],
  ["Spring league", ["Compete every game"], ["Teamwork"]],
  ["Summer camp", ["Skills & conditioning"], ["Agility", "Shooting volume"]],
  ["Off-season rest", ["Recovery"], ["Free play"]],
  ["Pre-season: conditioning", ["Game fitness"], ["Sprints", "Defensive slides"]],
  ["Motion offense", ["Move without the ball"], ["Cuts", "Spacing"]],
  ["Transition game", ["Run the floor"], ["Outlet pass", "Fast break"]],
  ["Holiday tournament", ["Apply it in games"], ["Press break", "Fair play"]],
] as const;

const VOLLEYBALL_YEAR = [
  ["League: serve receive", ["Pass to target"], ["Platform", "Footwork"]],
  ["League: attack", ["Hit with variety"], ["Approach", "Tips & rolls"]],
  ["League: blocking", ["Read the setter"], ["Block timing", "Swing block"]],
  ["Playoffs", ["Peak for playoffs"], ["Serving pressure", "Side-out"]],
  ["Beach & fun", ["Ball control outdoors"], ["Pepper", "Beach 2v2"]],
  ["Off-season strength", ["Jump strength"], ["Plyometrics", "Shoulder care"]],
  ["Rest", ["Recovery"], ["Mobility"]],
  ["Pre-season: jump & speed", ["Return to load"], ["Jump training", "Agility"]],
  ["Pre-season: systems", ["5-1 rotation"], ["Rotations", "Setter tempo"]],
  ["League: defense", ["Dig hard-driven balls"], ["Digging", "Floor defense"]],
  ["League: transition", ["Score from defense"], ["Transition attack"]],
  ["Winter break", ["Recovery & review"], ["Video review", "Mobility"]],
] as const;

export async function seedDemoData() {
  if (await User.countDocuments()) return;
  uid = 0;
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const mkUser = (email: string, name: string) => User.create({ email, name, passwordHash });

  const [admin, coach, parent, player, batumi] = await Promise.all([
    mkUser("admin@demo.test", "Nino Beridze"),
    mkUser("coach@demo.test", "Giorgi Lomidze"),
    mkUser("parent@demo.test", "Tamar Gelashvili"),
    mkUser("player@demo.test", "Davit Kapanadze"),
    mkUser("batumi@demo.test", "Levan Abashidze"),
  ]);

  const stars = await Academy.create({ name: "Tbilisi Stars Academy", slug: "tbilisi-stars", createdBy: admin._id });
  const batumiAc = await Academy.create({ name: "Batumi United", slug: "batumi-united", createdBy: batumi._id });
  await Membership.create([
    { userId: admin._id, academyId: stars._id, role: "admin" },
    { userId: coach._id, academyId: stars._id, role: "coach" },
    { userId: batumi._id, academyId: batumiAc._id, role: "admin" },
  ]);

  const season = `${today.getFullYear()}/${String((today.getFullYear() + 1) % 100).padStart(2, "0")}`;
  const mkTeam = (academyId: unknown, name: string, color: string, coachIds: unknown[], share?: string, sport = "Football") =>
    Team.create({ academyId, name, sport, season, color, coachIds, shareToken: share });

  const u10 = await mkTeam(stars._id, "U10 Lions", "#f2711c", [admin._id], "demo-u10-lions");
  const u14 = await mkTeam(stars._id, "U14 Eagles", "#e8590c", [coach._id], undefined, "Basketball");
  const mixed = await mkTeam(stars._id, "U17/U19 Wolves", "#7048e8", [coach._id], undefined, "Volleyball");
  const seniors = await mkTeam(stars._id, "Senior Squad", "#2547d0", [admin._id], "demo-seniors");
  const batumiTeams = await Promise.all([
    mkTeam(batumiAc._id, "Batumi U10 Dolphins", "#1098ad", [batumi._id]),
    mkTeam(batumiAc._id, "Batumi U14 Waves", "#0c8599", [batumi._id]),
    mkTeam(batumiAc._id, "Batumi Seniors", "#0b7285", [batumi._id], undefined, "Rugby"),
    mkTeam(batumiAc._id, "Batumi Veterans", "#495057", [batumi._id], undefined, "Tennis"),
  ]);

  // Players
  let n = 0;
  const players: { teamId: unknown; doc: { _id: unknown } }[] = [];
  async function addPlayers(team: { _id: unknown; academyId: unknown }, ages: number[], extra: Record<number, object> = {}) {
    for (let i = 0; i < ages.length; i++) {
      const doc = await Player.create({
        academyId: team.academyId,
        teamIds: [team._id],
        firstName: FIRST[(n * 7) % FIRST.length],
        lastName: LAST[(n * 5) % LAST.length],
        birthDate: birth(ages[i], i),
        ...extra[i],
      });
      n++;
      players.push({ teamId: team._id, doc });
    }
  }
  await addPlayers(u10, [9, 9, 8, 9, 10, 8, 9, 5, 9, 10], {
    0: { firstName: "Luka", lastName: "Gelashvili", parentEmails: ["parent@demo.test"], parentUserIds: [parent._id] },
  });
  await addPlayers(u14, [13, 14, 13, 12, 14, 13, 14, 13, 12], {
    0: { firstName: "Mariam", lastName: "Gelashvili", parentEmails: ["parent@demo.test"], parentUserIds: [parent._id] },
  });
  await addPlayers(mixed, [15, 16, 17, 18, 16, 18, 17, 15]);
  await addPlayers(seniors, [24, 29, 31, 22, 27, 35, 19, 47, 26, 33, 28], {
    0: { firstName: "Davit", lastName: "Kapanadze", email: "player@demo.test", userId: player._id },
  });
  for (const t of batumiTeams) await addPlayers(t, [10, 11, 25, 30].slice(0, 4));

  // Drills
  const drills = await Drill.insertMany(
    DRILLS.map((d) => ({ ...d, academyId: stars._id, createdBy: admin._id })),
  );
  const [rondo, gates, crosses, counter, ladder] = drills;

  // Practices: Mon/Wed/Fri for 3 weeks before and 3 weeks after this week
  const monday = mondayOf(today);
  const teamPlans = [
    { team: u10, blocks: [[ladder, "warmup", 15], [gates, "main", 25], [rondo, "main", 20], [null, "cooldown", 10]], goals: ["Use both feet", "Have fun"], loc: "Field 2, Vake Park" },
    { team: u14, blocks: [[rondo, "warmup", 15], [counter, "main", 30], [null, "cooldown", 10]], goals: ["Quick passing", "Support angles"], loc: "Field 1, Saburtalo" },
    { team: mixed, blocks: [[ladder, "warmup", 15], [counter, "main", 30], [crosses, "main", 25]], goals: ["Transitions"], loc: "Main stadium" },
    { team: seniors, blocks: [[rondo, "warmup", 15], [crosses, "main", 30], [counter, "main", 30], [null, "cooldown", 15]], goals: ["Finishing", "Pressing triggers"], loc: "Main stadium" },
  ] as const;
  const practices = [];
  for (const tp of teamPlans) {
    const roster = players.filter((p) => p.teamId === tp.team._id);
    for (let w = -3; w <= 3; w++) {
      for (const dayOff of [0, 2, 4]) {
        const date = addDays(monday, w * 7 + dayOff);
        const past = date < today;
        practices.push({
          teamId: tp.team._id,
          date,
          startTime: tp.team === seniors ? "19:00" : "17:00",
          endTime: tp.team === seniors ? "20:30" : "18:15",
          location: tp.loc,
          goals: tp.goals,
          blocks: tp.blocks.map(([d, phase, durationMin]) => ({
            phase,
            durationMin,
            drillId: d?._id,
            title: d ? d.title : "Stretching & feedback",
            notes: "",
          })),
          attendance: past
            ? roster.map((p, i) => ({ playerId: p.doc._id, status: (i + w + dayOff) % 7 === 0 ? "absent" : (i + dayOff) % 9 === 0 ? "late" : "present" }))
            : [],
        });
      }
    }
  }
  await Practice.insertMany(practices);

  // Weekly + monthly plans: each sport gets its own game-week shape. [kind, focus] per day, Mon–Sun.
  type W = [string, string][];
  const WEEKS: [unknown, W, string[]][] = [
    [u10, [["training", "Ball mastery"], ["off", ""], ["training", "Passing games"], ["off", ""], ["training", "Small-sided games"], ["game", "Have fun, play as a team"], ["off", ""]], ["Batumi U10 Dolphins", "Rustavi Kids", "Kutaisi Juniors"]],
    [u14, [["training", "Ball handling + layups"], ["fitness", "Footwork & core"], ["training", "Pick and roll"], ["video", "Review last game"], ["shootaround", "Free throws"], ["game", "Press break"], ["off", ""]], ["Batumi Waves", "Gori Hoops", "Telavi U14"]],
    [mixed, [["training", "Serve receive"], ["fitness", "Jump & strength"], ["training", "Setter tempo"], ["off", ""], ["training", "Block timing"], ["tournament", "Regional tournament"], ["tournament", "Regional tournament"]], ["Regional cup", "Regional cup", "League round"]],
    [batumiTeams[2], [["recovery", "Recovery + mobility"], ["fitness", "Weights + speed"], ["training", "Contact + breakdown"], ["off", ""], ["training", "Lineout + team run"], ["game", "Front-foot ball"], ["off", ""]], ["Kutaisi RFC", "Tbilisi Lelos B", "Rustavi RFC"]],
    [batumiTeams[3], [["training", "Serve + return"], ["off", ""], ["training", "Net play"], ["fitness", "Footwork & mobility"], ["training", "Match play"], ["tournament", "Club doubles"], ["off", ""]], ["Club doubles", "Club doubles", "Veterans open"]],
    [seniors, [["recovery", "Recovery + mobility"], ["off", ""], ["training", "Possession & pressing"], ["training", "Transitions"], ["training", "Set pieces + finishing"], ["game", "Win at home"], ["off", ""]], ["Dinamo B", "Batumi Seniors", "Torpedo Reserves"]],
  ];
  for (const [t, week, opponents] of WEEKS as [typeof u10, W, string[]][]) {
    const kind = t === u10 || t === u14 ? "kids" : "adults";
    for (const w of [-1, 0, 1]) {
      await WeeklyPlan.create({
        teamId: t._id,
        weekStart: ymd(addDays(monday, w * 7)),
        days: week.map(([k, focus], day) => ({
          day, kind: k, focus,
          opponent: k === "game" || k === "tournament" ? opponents[w + 1] : undefined,
          notes: k === "off" ? "" : k === "game" ? (t === u14 ? "Arrive 45 min before tip-off" : "Arrive 45 min before kick-off") : kind === "kids" ? "Bring water" : "Arrive 15 min early to warm up",
        })),
        publishedAt: new Date(),
      });
    }
    const month = ym(today);
    const next = ym(new Date(today.getFullYear(), today.getMonth() + 1, 1));
    await MonthlyPlan.create([
      { teamId: t._id, month, focus: kind === "kids" ? "Winter tournament prep" : "Finishing & set pieces", goals: kind === "kids" ? ["Play as a team", "Fair play"] : ["Score 2+ per game", "Clean sheets at home"], notes: "Tournament at the end of the month.", publishedAt: new Date() },
      { teamId: t._id, month: next, focus: kind === "kids" ? "Back to basics" : "Pre-season fitness", goals: ["Fitness tests in week 1"], notes: "" },
    ]);
    const year = t === u14 ? BASKETBALL_YEAR : t === mixed ? VOLLEYBALL_YEAR : kind === "kids" ? KIDS_YEAR : ADULT_YEAR;
    await YearlyProgram.create({
      teamId: t._id,
      season: String(today.getFullYear()),
      months: year.map(([theme, goals, keySkills], i) => ({ month: i + 1, theme, goals, keySkills })),
    });
  }

  // Tournaments: one drawn cross-academy cup with some results, one draft
  const cupTeams = [u10, u14, mixed, seniors, ...batumiTeams].map((t) => String(t._id));
  const groups = [
    { name: "Group A", teamIds: [cupTeams[0], cupTeams[5], cupTeams[3], cupTeams[6]] },
    { name: "Group B", teamIds: [cupTeams[4], cupTeams[1], cupTeams[7], cupTeams[2]] },
  ];
  const scores = [[2, 1], [0, 0], [3, 2], [1, 4], [2, 2], [1, 0]];
  let s = 0;
  const fixtures = groups.flatMap((g, gi) =>
    roundRobin(g.teamIds).map((f) => {
      const sc = f.round === 1 ? scores[s++ % scores.length] : undefined;
      return { groupIndex: gi, round: f.round, homeTeamId: f.home, awayTeamId: f.away, homeScore: sc?.[0], awayScore: sc?.[1] };
    }),
  );
  await Tournament.create({
    organizerAcademyId: stars._id, createdBy: admin._id, name: "Winter Cup " + today.getFullYear(),
    sport: "Football", startDate: addDays(today, -3), teamIds: cupTeams, groupCount: 2, groups, fixtures, status: "drawn",
  });
  await Tournament.create({
    organizerAcademyId: stars._id, createdBy: admin._id, name: "Spring Kids Festival",
    sport: "Football", startDate: addDays(today, 90), groupCount: 2, status: "draft",
    teamIds: [u10, u14, batumiTeams[0], batumiTeams[1]].map((t) => t._id),
  });
  console.log("[db] Demo data loaded");
}
