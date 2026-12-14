# Sports Draw — MVP Specification

Planning tool for sports academies: training plans (weekly / monthly / yearly), practices with drawn drills, and tournament draws. Two experiences: **Kids (6–16)** and **Adults (17–45)**.

Stack: **Next.js (App Router, full-stack) · MongoDB (Mongoose) · Vercel** · JWT auth (Google sign-in later).

---

## 1. Decisions from Q&A

| Topic | Decision |
|---|---|
| "Draw" | **Both**: a drill drawing board and tournament draws |
| Sports | Generic: sport is a free-text field on the team; field templates are generic |
| Roles | Academy admin, Coach, Parent (kids), Player / athlete |
| Onboarding | Self sign-up → create an academy → become its admin → add coaches |
| Coach scope | Belongs to **one academy** and can coach **many teams** in it |
| Adding players | The coach adds players manually (name, birth date, emails) |
| Account linking | The coach enters player and parent emails; signing up with a matching email links the account automatically |
| Kids / Adults split | **Computed per player from birth date** (≤16 → Kids, ≥17 → Adults) |
| Out-of-range ages | Allowed with a warning (<6 counts as Kids, >45 counts as Adults) |
| Mixed teams | Allowed; each player and parent sees the side that matches the player's age |
| Kids vs Adults differences | (1) look and feel (playful vs clean theme); (2) kids are managed by parents |
| Visibility | Login required, plus a **public read-only share link** per team |
| Practice contents | Date, time and place · goals · ordered drills (warm-up, main, cool-down, with durations) · drill diagrams · attendance |
| Weekly and monthly plans | **Separate plan documents**, not views of the practice calendar |
| Yearly program | **Month-by-month themes** (12 months: theme, goals, key skills) |
| "Upload" | Built in the app with forms; no file uploads or imports |
| Drill library | **Shared per academy** |
| Drawing board | Generic field backgrounds · players, cones and balls in 2 team colors · arrows, lines and free drawing. *No PNG export* |
| Tournaments | Random group draw (with optional pots) · round-robin fixtures · results and standings. *No knockout bracket* |
| Tournament teams | Teams registered in the app, from **any academy** |
| Languages | **English + Georgian (ka)** |
| Devices | Desktop-first; responsive for viewing on mobile |
| Extras | **Email notifications** when schedules change |
| Delivery | All features before the first deploy |

### Defaults I chose (you can change these)
- **Practice date, time and location** are included even though they weren't ticked: a practice can't appear in a calendar without them.
- **JWT storage** (question skipped): httpOnly, Secure, SameSite=Lax cookies. A short-lived access token (15 min) plus a refresh token (30 days) with a `tokenVersion` on the user, so logout invalidates every session. This works with Next.js middleware and server components, and it is safer against XSS than localStorage.
- **Team theme**: team pages use the Kids theme if every player is ≤16, the Adults theme if every player is ≥17, and a neutral theme for mixed teams.
- **Cross-academy tournaments**: the organizer can add any team. Coaches of the added teams see the tournament read-only, and only the organizer enters results.

---

## 2. Roles & permissions

| Action | Academy admin | Coach | Parent | Player |
|---|---|---|---|---|
| Manage academy and invite coaches | ✅ | – | – | – |
| Create or edit teams | ✅ | own teams | – | – |
| Add or edit players | ✅ | own teams | – | – |
| Create practices and weekly, monthly and yearly plans | ✅ | own teams | – | – |
| Drill library (academy-wide) | ✅ | ✅ create/edit own | – | – |
| Mark attendance | ✅ | own teams | – | – |
| Create tournaments and enter results | ✅ | ✅ | – | – |
| View schedules and plans | ✅ | ✅ | child's teams | own teams |
| Generate or revoke the share link | ✅ | own teams | – | – |

A user can hold several roles at once, for example a coach who is also a parent.

---

## 3. Data model (MongoDB collections)

```
User          { email*, passwordHash, name, locale('en'|'ka'), tokenVersion,
                googleId? (later), createdAt }
Academy       { name, slug*, createdBy, createdAt }
Membership    { userId, academyId, role: 'admin'|'coach' }          // unique(userId)  → one academy per coach
Team          { academyId, name, sport, season, coachIds[], shareToken?, createdAt }
Player        { academyId, teamIds[], firstName, lastName, birthDate,
                email?, parentEmails[], userId?, parentUserIds[] }   // side = f(birthDate), computed
Practice      { teamId, date, startTime, endTime, location, goals[],
                blocks: [{ phase:'warmup'|'main'|'cooldown', drillId?, title,
                           durationMin, notes }],
                attendance: [{ playerId, status:'present'|'absent'|'late'|'excused' }] }
Drill         { academyId, createdBy, title, description, tags[],
                diagram: { background, elements[] } }               // JSON scene, rendered client-side
WeeklyPlan    { teamId, weekStart (Monday), days: [{ day, focus, notes }], publishedAt? }
MonthlyPlan   { teamId, month 'YYYY-MM', focus, goals[], notes, publishedAt? }
YearlyProgram { teamId, season, months: [{ month 1–12, theme, goals[], keySkills[] }] }
Tournament    { organizerAcademyId, createdBy, name, sport, startDate,
                teamIds[], pots?: [[teamId]], groups: [{ name, teamIds[] }],
                fixtures: [{ groupIndex, round, homeTeamId, awayTeamId, date?,
                             homeScore?, awayScore? }],
                status: 'draft'|'drawn'|'in_progress'|'finished' }
```
Standings are computed from fixtures (W/D/L, GF/GA, points 3/1/0), not stored.

---

## 4. Features & pages

**Auth**: `/sign-up`, `/sign-in`, `/sign-out`; bcrypt password hashing; `jose` for JWT (works in Edge middleware); Zod validation; rate limiting on auth routes. On sign-up, link any `Player` records whose `email` or `parentEmails` match.

**Onboarding**: after sign-up, choose "Create an academy" or "I'm a parent or player" (linked automatically by email).

**Academy**: settings and a coaches list; the admin adds a coach by email (the coach is linked on sign-up, or immediately if the account exists).

**Teams**: list, create, team page with tabs: *Players · Practices · Weekly · Monthly · Yearly · Share*.

**Players**: table with an age badge and a Kids or Adults tag; a warning when the age is outside 6–45.

**Practices**: calendar list; editor with goals, an ordered block list (drag to reorder, pick from the drill library, duration total), and attendance.

**Plans**: weekly editor (7 days: focus and notes), monthly editor, yearly 12-month grid.

**Drill library**: search and filter by tags; the drawing board editor:
- backgrounds: blank, full pitch, half pitch, court (generic)
- tools: player (team A or B, numbered), cone, ball, goal, arrows (run, pass, dribble), line, freehand, text, select, move, delete, undo and redo
- suggested library: **react-konva** (canvas, good drag-and-drop); the scene is stored as JSON

**Tournaments**: create → add teams from any academy (search) → optional pots → **random group draw** (seeded, with an animated reveal) → generate **round-robin fixtures** (circle method) → enter results → live standings.

**Share link**: `/s/[shareToken]` is a read-only team schedule (practices, weekly, monthly and yearly plans), with no player personal data.

**Notifications**: email to linked parents and players when a weekly or monthly plan is published or a practice changes (provider: **Resend**, sent from a route handler).

**i18n**: `next-intl`, locales `en` and `ka`, with a per-user locale.

**Themes**: a `kids` / `adults` / `neutral` CSS theme selected per page context.

---

## 5. Architecture notes for Vercel
- One cached Mongoose connection in `lib/db.ts` (`global` cache) to avoid connection storms on serverless.
- Server Actions and route handlers for mutations; authorization checks in a shared `requireRole()` helper.
- `middleware.ts` verifies the access token and refreshes it from the refresh cookie.
- Environment variables: `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RESEND_API_KEY`, `APP_URL`.
- MongoDB Atlas: allow Vercel's access (0.0.0.0/0 with a strong user, or Atlas Vercel integration).
- Google sign-in later: add `googleId` to `User`, an OAuth route, and issue the same JWTs, so nothing else changes.

---

## 6. Build order (shipping everything together, built in this sequence)
1. Project setup, DB connection, i18n skeleton, themes
2. Auth (sign up, sign in, refresh, logout, middleware)
3. Academy, memberships, coaches
4. Teams and players (age computation, email linking)
5. Practices and attendance
6. Weekly, monthly and yearly plans and the share link
7. Drill library and drawing board
8. Tournaments (draw, fixtures, results, standings)
9. Email notifications
10. Georgian translations, polish, deploy to Vercel

---

## 7. Open questions
- **UI stack** (skipped): Tailwind + shadcn/ui, Tailwind only, or port the existing `styles.css` prototype?
- Confirm the JWT cookie default above.
- Should the existing `index.html` / `styles.css` prototype be kept as the design reference or replaced?
- Do you already have a domain and an email-sender address for Resend?
