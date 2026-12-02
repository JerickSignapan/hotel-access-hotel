# Hotel Access Audit

AI-assisted auditing of hotel door-lock access against guest reservations. Built with Next.js 15, TypeScript, Tailwind CSS v4, shadcn/ui and MongoDB.

## Requirements

- Node.js 20.6+ (developed on Node 24)
- MongoDB Community Server running locally (`mongodb://127.0.0.1:27017`)
- Optional: [Ollama](https://ollama.com) with `qwen2.5:7b` for AI explanations

## First-time setup

```bash
npm install

# 1. Create your local settings (git-ignored)
cp .env.example .env.local
#    then edit .env.local: set SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD (10+ characters)

# 2. Create indexes, the first administrator, and load the sample audit
npm run db:seed -- --sample-data

# 3. Start the app
npm run dev
```

Open http://localhost:3000 and sign in with the admin email and password from `.env.local`.

## Users and roles

| Role | Can do |
|---|---|
| Administrator | Everything, including Settings |
| Investigator | Review findings, assign, add notes, export reports |
| Viewer | Read-only |

There is no user-management page yet. Add users from the command line; a temporary password is printed once:

```bash
npm run user:create -- --email j.ramos@bayviewgrand.local --name "J. Ramos" --role investigator
```

Reset the first administrator's password (after changing `SEED_ADMIN_PASSWORD` in `.env.local`):

```bash
npm run db:seed -- --reset-admin-password
```

## Sample data

`npm run db:seed -- --sample-data` loads the design's sample audit (AUD-2026-031) if the database has none.
`npm run db:seed -- --reset-sample-data` wipes findings, door events, reservations, notes, exports and the audit trail, then reloads the sample. Users and Settings are kept.

## Project layout

```
src/app/(app)/        signed-in pages (dashboard, logs, anomalies, rooms, reports, settings…)
src/app/login/        sign-in page
src/components/       UI, grouped by page; shared pieces in components/shared
src/server/           server-only code: MongoDB connection, auth, repository, server actions
src/lib/              shared logic and types (filters, report generation, settings model)
src/lib/mock-data/    the sample audit used by the seed script
scripts/              seed and user CLI scripts (run with tsx)
design-references/    the Claude Design screenshots the UI follows
```

## Status

- Done: all 10 designed pages, login and roles, data stored in MongoDB (review status, assignment, notes, settings, export history, audit trail).
- Next: real upload parsing of doorlock and reservation reports, the detection engine, and AI explanations via Ollama.
