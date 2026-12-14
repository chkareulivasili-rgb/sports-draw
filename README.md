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

Demo accounts and data are not created in a real database.

## Deploy (Vercel)

Set `MONGODB_URI` and `JWT_SECRET` in the Vercel project's environment variables.
