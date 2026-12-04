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

Administrators manage people on the **Users** page: add a user (a temporary password is shown once), edit name/email/role, reset a password, or disable an account. Users with a temporary password are sent to **Account** to choose their own after signing in. The last active administrator can't be disabled or demoted.

From the command line (same temporary-password flow):

```bash
npm run user:create -- --email j.ramos@kekehyu.local --name "J. Ramos" --role investigator
```

If you change the first administrator's email on the Users page, update `SEED_ADMIN_EMAIL` in `.env.local` too — `db:seed` never creates a second administrator.

Reset the first administrator's password (after changing `SEED_ADMIN_PASSWORD` in `.env.local`):

```bash
npm run db:seed -- --reset-admin-password
```

## Sample data

`npm run db:seed -- --sample-data` loads the design's sample audit (AUD-2026-031) if the database has none.
`npm run db:seed -- --reset-sample-data` removes the sample audit's records and reloads them.
`npm run db:seed -- --remove-sample-data` removes the sample audit for good. Both only touch the sample (AUD-2026-024 … 031) — real uploads, users and Settings are kept.

## Detection engine

Submitting on **Upload & Analyze** runs the rule-based engine (`src/lib/audit/engine.ts`) straight away. It only judges the dates both reports cover; door events outside that period stay "Not analysed".

| Finding | When |
|---|---|
| Post-Checkout Access | Guest card used after checkout + grace, within 24 h, no later stay (high if > 2 h or at night) |
| Vacant Room Access | Guest card used when the room has no stay — no booking, a cancelled/no-show booking, or > 24 h after the last checkout |
| Unusual Time Access | Authorised staff card used inside the unusual-hours window (medium if the room was occupied) |
| Staff Access Audit | Card types set to "Require logged reason" (emergency) or "Always flag" in Settings |
| Unknown / Incomplete Record | Staff-type card with a blank holder or one not on the authorised list |
| Repeated Access | A room opened at least *threshold* times within the repeat window |

Thresholds come from Settings → Audit rules. Risk sensitivity scales the checkout grace period (low ×2, high ×½).

Run analysis for submitted audits. Re-running a completed audit (e.g. after changing Settings) replaces its findings, so review status and assignments are lost and existing notes may point at a different finding — do it before anyone starts reviewing:

```bash
npm run audit:run                   # every audit still "Awaiting analysis"
npm run audit:run -- AUD-2026-032   # one audit
```

## AI wording (Ollama)

The engine decides what is a finding; the local model (`OLLAMA_MODEL`, default `qwen2.5:7b`) only rewrites each finding's explanation and the executive summary into plain language. It runs in the background after **Analyze** (about 1 minute for 20 findings on a GPU) and the results page shows progress. Every AI answer is checked: if it contains a number that isn't in the facts, it is retried once and otherwise the rule-based text is kept. If Ollama isn't running, the rule-based text stays and the results page offers **Try again**.

```bash
npm run audit:run -- AUD-2026-033 --ai-only   # (re)write AI wording only; findings and reviews are kept
```

## Tests

```bash
npm test   # detection rules, import parsing, date filters, AI number check
```

## Audit maintenance

On **Audit History**, open an audit's row to:

- **Analyse now**: for audits still "Awaiting analysis" or "Failed" (investigators and admins).
- **Re-analyse with current Settings**: admins only. This replaces the findings, so review status and notes on the old findings are lost.
- **Delete audit**: admins only. This removes its door events, reservations, findings and notes.

**Settings → Keep audit data for (days)** sets the retention period (default 365, 0 = forever). Older audits are deleted after each new analysis and by the nightly backup.

## Backups

MongoDB's `mongodump` isn't needed. The app's own script writes every collection (except login sessions) as compressed EJSON:

```bash
npm run db:backup                          # backups/<date_time>/, keeps the newest 14
npm run db:backup -- --dir E:/audit-backups --keep 30
npm run db:restore -- backups/2026-12-04_0200            # dry run: shows what's inside
npm run db:restore -- backups/2026-12-04_0200 --confirm  # REPLACES current data
```

Backups contain guest data. Keep them on this machine or an encrypted drive. `backups/` is git-ignored.

Schedule it nightly at 2 AM (run once in an administrator Command Prompt):

```bat
schtasks /create /tn "Hotel Access Audit backup" /sc daily /st 02:00 /tr "\"D:\PROJECT\hotel-access-audit\scripts\windows\backup.cmd\""
```

## Running in production

`npm run dev` is for development only. For daily use:

```bash
npm run build     # after every update; output goes to .next-prod (doesn't disturb npm run dev)
npm run start -- -p 3000 -H 127.0.0.1
```

To start it automatically when this Windows user signs in (same account that has Node.js and Ollama):

```bat
schtasks /create /tn "Hotel Access Audit" /sc onlogon /tr "\"D:\PROJECT\hotel-access-audit\scripts\windows\start-server.cmd\""
```

Logs go to `logs/server.log` and `logs/backup.log`. MongoDB already runs as a Windows service. Ollama starts with the user's sign-in (tray app). If it isn't running, the rule-based text is used and the results page offers **Try again**.

**Other computers on the hotel network:** the app listens only on this PC (`127.0.0.1`). Before opening it to the network, put it behind HTTPS (e.g. Caddy or IIS with a certificate). In production the login cookie is marked *Secure*, so sign-in over plain `http://<ip>` will not work. That is intentional, because passwords and guest data must not travel unencrypted.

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
