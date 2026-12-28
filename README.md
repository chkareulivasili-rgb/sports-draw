# Sports Draw

Next.js + MongoDB app for sports academies: practices, weekly, monthly and yearly plans, a drill drawing board, and tournament draws, with Kids (6–16) and Adults (17–45) experiences. See [MVP-SPEC.md](MVP-SPEC.md).

## Run locally

1. Copy `.env.example` to `.env.local` and fill it in. `MONGODB_URI` (a MongoDB Atlas connection string) and `JWT_SECRET` are required.
2. In MongoDB Atlas, under Network Access, allow your computer's IP address (and `0.0.0.0/0` for Vercel).
3. Run:

```powershell
npm install
npm run dev
```

Open http://localhost:3000 and create an account with **Create your game**. A coach creates the academy right after signing up, then adds teams, players and parents.

## Settings (.env.local)

- `MONGODB_URI`: your MongoDB Atlas connection string. The app uses the database named in it (`/sports-draw`).
- `JWT_SECRET`: a long random string
- `RESEND_API_KEY` and `EMAIL_FROM` (optional): sends the sign-up confirmation email and email alarms. Without a key, emails are only logged and new accounts count as confirmed at sign-up, so anyone could sign up with an email a coach invited. Add a key before real families use the app. Alarms still work as phone and browser pop-ups.
- `APP_URL` (optional): the public address used in email links
- `APP_TIMEZONE` (optional): the academy time zone, default `Asia/Tbilisi`
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: phone and browser alarms. Make a pair with `npx web-push generate-vapid-keys`.
- `CRON_SECRET`: protects the alarm runner `/api/cron/reminders`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional): "Continue with Google" on sign-up and sign-in. Create a "Web application" OAuth client in Google Cloud console; add `http://localhost:3000/api/auth/google/callback` and `https://<your-site>/api/auth/google/callback` as redirect URIs.
- `CLOUDINARY_URL` (optional): photo uploads for profile photos, the academy logo and player photos. Copy the "API environment variable" from Cloudinary console > Settings > API Keys. Without it, `npm run dev` saves photos in `public/dev-photos` on your computer, and the live site hides the upload buttons. Only JPG, PNG and WebP up to 2 MB, saved as WebP, at most 30 uploads per user in 10 minutes. Photos get unguessable public addresses; the shared team page never shows them.

## Admin panel

`/admin` shows statistics for every MongoDB collection, and lets a system admin view, filter, create, edit and delete its records. Everyone else gets "not found".

The first system admin is set in the database: in MongoDB Atlas, open the `users` collection and add the field `role` with the value `admin` (string) to that user. Later ones can be set in the panel (Users > Edit > System role). This is not the academy admin role, which everyone who creates an academy gets.

## Deploy (Vercel)

Set `MONGODB_URI`, `JWT_SECRET`, `APP_URL`, the `VAPID_*` keys and `CRON_SECRET` (later `RESEND_API_KEY` and `EMAIL_FROM` for email) in the Vercel project's environment variables.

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
