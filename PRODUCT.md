# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: coaches at sports academies, planning practices, drawing drills and running tournaments for the teams they coach. A coach belongs to one academy and can coach many teams in it.

Secondary (from MVP-SPEC.md): academy admins who manage the academy, teams and coaches; parents of kids (6–16) who follow their child's schedule; players who view their own teams' plans.

## Product Purpose

A planning tool for sports academies. Coaches build practices (goals, ordered drills with durations, attendance), weekly, monthly and yearly plans, a shared drill library with a drawing board, and tournament draws with fixtures and standings. Parents and players see the schedules and plans that apply to them.

## Positioning

All-in-one planning: practices, weekly to yearly plans, drill diagrams and tournament draws live in one place, instead of spread across separate tools.

## Operating Context

- Desktop-first for coaches and admins; responsive for viewing on mobile.
- Login required; each team also has a public read-only share link (`/s/[token]`) with no player personal data.
- Sport is generic (a free-text field on the team); field backgrounds are generic (blank, full pitch, half pitch, court).
- Email notifications to linked parents and players when plans are published or practices change (planned).

## Capabilities and Constraints

- Roles: academy admin, coach, parent, player; one user can hold several. A separate system admin (`User.role`) runs `/admin`, with statistics and full editing of every collection.
- Kids (6–16) and Adults (17–45) side is computed per player from birth date. Ages outside 6–45 are allowed with a warning.
- Kids vs Adults differ in look and feel (playful vs clean theme) and kids are managed by parents. Mixed teams use a neutral theme.
- Tournaments: random group draw with optional pots, round-robin fixtures, results and standings. No knockout bracket.
- Drawing board: no PNG export. No file imports; the only uploads are photos (profile, academy logo, players), stored in Cloudinary.
- Languages: English and Georgian (ka).
- Stack: Next.js (App Router) + MongoDB (Mongoose), deployed on Vercel.
- Undecided: whether the older prototype (`index.html`, `styles.css`, `app.js`) is the visual reference or gets replaced.

## Evidence on Hand

- Product spec: `MVP-SPEC.md`.
- Demo data: `src/lib/seed.ts` (demo accounts in demo mode).
- No real testimonials, customer logos or usage numbers exist; do not invent them.

## Product Principles

1. Coaches come first: planning tasks should be fast for the person running practice.
2. One place for the whole season, from a single practice to the yearly program.
3. Show each person only what applies to them (their team, their child, their age side).
4. Respect kids' privacy: shared views never expose player personal data.
