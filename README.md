# Finance Tracker

Local, offline-first personal finance and expense tracker for a single household,
with support for up to four users.

## Features

- First-run administrator setup and protected JWT login
- Admin-managed users, password changes, deactivation, and password reset
- Debit/credit transactions, categories, sub-categories, payment sources, bulk entry,
  filtering, search, and CSV export
- Monthly dashboard, spending trends, category/source charts, and heatmap data
- Recurring reminders, snooze, completion, and IST cron processing
- Mutual funds, fixed deposits, savings accounts, low-balance alerts, and account transfers
- Monthly salary and planned-expense calculations
- Local Ollama insights and confirm-before-save natural-language transaction entry
- Responsive Tailwind UI with dark/light mode

## Prerequisites

- Windows
- Node.js 18+ and Corepack
- pnpm 9
- Microsoft SQL Server Express or Developer Edition
- SQL Server Configuration Manager
- Optional: Ollama at `127.0.0.1:11434`

## First-time setup

Open PowerShell in the repository root.

```powershell
corepack enable
corepack pnpm install
Copy-Item .env.example .env
```

Generate strong values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
Do not commit `.env`.

### SQL Server

1. Start the `MSSQLSERVER` service.
2. Enable TCP/IP for `MSSQLSERVER` in SQL Server Configuration Manager.
3. Set the TCP/IP port to `1433`.
4. Restart SQL Server.
5. Create a database named `FinanceTracker`.

The default Windows Authentication connection is:

```text
sqlserver://localhost:1433;database=FinanceTracker;integratedSecurity=true;trustServerCertificate=true;encrypt=true
```

Verify connectivity:

```powershell
sqlcmd -S localhost -d FinanceTracker -E -Q "SELECT 1;"
```

If Windows Authentication cannot be used by Prisma, create a dedicated
`finance_tracker` SQL login with `db_owner` on `FinanceTracker`, then set
`DATABASE_URL` to SQL authentication in `.env`. Keep the password only in `.env`.

### Database migrations

Apply all migrations from the API package:

```powershell
corepack pnpm --dir apps/api prisma:migrate
```

The migration command is interactive on a first migration run. For a fresh local
database, `prisma migrate dev` creates and applies migrations.

### Development seed

The DEV-only seed creates an idempotent development admin and default payment
sources. It does not run in production.

```powershell
$env:NODE_ENV='development'
corepack pnpm --dir apps/api prisma:seed
```

Development login:

```text
Email: dev@finance-tracker.local
Password: DevAdmin123!
```

Change this password immediately. The seed user also uses a stronger password
policy of at least 12 characters with uppercase, lowercase, and numeric characters.

To remove seed data, delete the seed records directly or reset the local database.

## Environment variables

| Variable             | Purpose                                      |
| -------------------- | -------------------------------------------- |
| `DATABASE_URL`       | SQL Server Prisma connection                 |
| `JWT_ACCESS_SECRET`  | Access-token signing secret                  |
| `JWT_REFRESH_SECRET` | Reserved refresh-token signing secret        |
| `JWT_ACCESS_TTL`     | Access-token lifetime, for example `15m`     |
| `JWT_REFRESH_TTL`    | Reserved refresh lifetime, for example `30d` |
| `OLLAMA_HOST`        | Ollama host, currently `127.0.0.1`           |
| `OLLAMA_PORT`        | Ollama port, currently `11434`               |
| `OLLAMA_MODEL`       | Ollama model, default `qwen2.5:7b`           |
| `API_PORT`           | NestJS port, default `3000`                  |
| `WEB_PORT`           | Vite port, default `5173`                    |

## Run the app

For the simplest desktop use, run `start-finance-tracker.bat` or
`start-finance-tracker.ps1` from the repository root. The launcher starts the API
and web app in a PowerShell window and opens `http://localhost:5173/`.

To start automatically after Windows sign-in:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\setup-windows-startup.ps1
```

This creates a hidden Windows Task Scheduler entry named `Finance Tracker`.
To remove it:

```powershell
Unregister-ScheduledTask -TaskName 'Finance Tracker' -Confirm:$false
```

Start both the API and web app:

```powershell
corepack pnpm dev
```

- Web app: `http://localhost:5173`
- API: `http://127.0.0.1:3000`
- API health/status: `http://127.0.0.1:3000/api/auth/status`

Vite proxies `/api` requests to the NestJS API automatically.

For separate terminals:

```powershell
# Terminal 1
corepack pnpm --dir apps/api dev

# Terminal 2
corepack pnpm --dir apps/web dev
```

## Test commands

```powershell
corepack pnpm build
corepack pnpm lint
corepack pnpm test
corepack pnpm format:check
```

Run the Playwright smoke test after installing Chromium:

```powershell
corepack pnpm --dir apps/web exec playwright install chromium
corepack pnpm --dir apps/web e2e
```

## CSV export

Authenticated transaction exports are available at:

```text
GET /api/transactions/export
```

The export supports the transaction query filters and downloads
`transactions.csv`.

## Database reset

To reset the local development database and reapply migrations:

```powershell
corepack pnpm --dir apps/api exec prisma migrate reset --schema prisma/schema.prisma
$env:NODE_ENV='development'
corepack pnpm --dir apps/api prisma:seed
```

Never run migration reset or the seed against production data.

## Dependency licenses

SQL Server is the deliberate proprietary exception; it is not bundled or redistributed
here. Application dependencies are OSI-approved and free for personal and commercial use.

| Dependency                 | License    |
| -------------------------- | ---------- |
| React, React DOM, Vite     | MIT        |
| NestJS and NestJS Schedule | MIT        |
| Prisma                     | Apache-2.0 |
| TypeScript                 | Apache-2.0 |
| Tailwind CSS               | MIT        |
| Recharts                   | MIT        |
| React Hook Form            | MIT        |
| Zod                        | MIT        |
| TanStack Query             | MIT        |
| date-fns                   | MIT        |
| Sonner                     | MIT        |
| bcrypt                     | MIT        |
| Passport/JWT packages      | MIT        |
| Vitest                     | MIT        |
| Testing Library            | MIT        |
| Supertest                  | MIT        |
| Playwright                 | Apache-2.0 |

Run `corepack pnpm licenses list --long` before releases to audit exact installed
package metadata.

## Dependency licenses

Application dependencies are free/open-source. SQL Server is the deliberate
exception because it is supplied locally by the user and is not bundled or
redistributed here.

| Dependency                                                    | License    |
| ------------------------------------------------------------- | ---------- |
| React, React DOM                                              | MIT        |
| NestJS                                                        | MIT        |
| Prisma                                                        | Apache-2.0 |
| TypeScript                                                    | Apache-2.0 |
| Vite                                                          | MIT        |
| Tailwind CSS                                                  | MIT        |
| shadcn/ui pattern; generated components are MIT where adopted | MIT        |
| Recharts                                                      | MIT        |
| React Hook Form                                               | MIT        |
| Zod                                                           | MIT        |
| TanStack Query                                                | MIT        |
| date-fns                                                      | MIT        |
| Sonner                                                        | MIT        |
| NestJS Schedule / cron                                        | MIT        |
| Vitest                                                        | MIT        |
| Testing Library                                               | MIT        |
| Supertest                                                     | MIT        |
| Playwright                                                    | Apache-2.0 |

## CSV export

Authenticated transaction exports are available at
`GET /api/transactions/export` and include the active query filters.

## Database reset

For local development, reset from the API package with
`pnpm prisma migrate reset`, then optionally run
`pnpm prisma:seed`. Never run the seed in production.

Run `pnpm licenses list --long` to audit installed package license metadata before
new releases.
