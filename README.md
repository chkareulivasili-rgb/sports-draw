# Sports Draw

Next.js + MongoDB app for sports academies: practices, weekly, monthly and yearly plans, a drill drawing board, and tournament draws, with Kids (6–16) and Adults (17–45) experiences. See [MVP-SPEC.md](MVP-SPEC.md).

## Run locally

```powershell
npm install
npm run dev
```

Open http://localhost:3000.

**Demo mode:** when `MONGODB_URI` is not set, the app starts a temporary in-memory MongoDB and loads demo data from `src/lib/seed.ts`. The sign-in page shows one-click demo accounts. All changes are lost when the dev server stops. The first start downloads a MongoDB binary (around 100 MB), so it can take a minute.

## Real database

Copy `.env.example` to `.env.local` and set:

- `MONGODB_URI`: your MongoDB Atlas connection string
- `JWT_SECRET`: a long random string (required in production)
- `RESEND_API_KEY` and `EMAIL_FROM`: sends the sign-up confirmation email (required in production). Invites to players, parents and coaches only link to confirmed emails.
- `APP_URL` (optional): the public address used in email links
- `APP_TIMEZONE` (optional): the academy time zone, default `Asia/Tbilisi`
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: phone and browser alarms. Make a pair with `npx web-push generate-vapid-keys`.
- `CRON_SECRET`: protects the alarm runner `/api/cron/reminders`

Demo accounts and data are not created in a real database.

## Deploy (Vercel)

Set `MONGODB_URI`, `JWT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`, the `VAPID_*` keys and `CRON_SECRET` in the Vercel project's environment variables.

## Alarms

Players and parents get an alarm 4 hours before each game and 2 hours before each practice, by email and, on devices where they turned it on under Settings, as a phone or browser notification. Game alarms need a start time on the game day in the weekly plan.

A running server (`npm run dev`, `next start`) checks for due alarms every minute by itself. On Vercel nothing keeps running, so a scheduler must call `GET /api/cron/reminders` every 5 minutes with the header `Authorization: Bearer <CRON_SECRET>`:

- **Free:** a cron service such as cron-job.org or GitHub Actions on a schedule.
- **Vercel Pro:** add `{"crons": [{"path": "/api/cron/reminders", "schedule": "*/5 * * * *"}]}` to a `vercel.json`. Vercel sends the secret itself. The Hobby plan rejects crons that run more than once a day, so the deploy would fail there.

Parents also get a pop-up and an email right away when a coach moves or cancels an upcoming practice or game. Children who replied "Can't go" get no alarm for that event.

## For parents and players

- **Going / Can't go** for every practice and game day, per child. Coaches see who comes.
- **Carpool:** offer free seats or ask for a ride. If a driver cancels, the children's ride requests come back.
- **Calendar:** Settings gives a private link that adds every practice and game to Google, Apple or Outlook calendar. "Make a new link" stops the old one.
- **Directions** to every practice location and game venue.
