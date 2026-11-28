# Finance Tracker

Local, offline-first personal finance and expense tracker.

## Phase 0 setup

### Prerequisites

- Node.js 18+ with Corepack
- pnpm 9
- Microsoft SQL Server Express or Developer Edition
- Windows authentication or a dedicated SQL login

### Install

```powershell
corepack enable
corepack pnpm install
Copy-Item .env.example .env
```

Update `.env` for your local SQL Server, JWT secrets, and Ollama connection.

### SQL Server

The default configuration uses Windows Authentication:

```text
sqlserver://localhost:1433;database=FinanceTracker;integratedSecurity=true;trustServerCertificate=true;encrypt=true
```

Port `1433` must be enabled for TCP/IP in SQL Server Configuration Manager.
The SQL Server service must be running and the `FinanceTracker` database must exist.

If Windows Authentication cannot be used with Prisma, create a dedicated
`finance_tracker` SQL login with `db_owner` on `FinanceTracker`, then switch
`DATABASE_URL` to SQL authentication. The password belongs only in `.env`.

### Ollama

```text
OLLAMA_HOST=127.0.0.1
OLLAMA_PORT=11434
OLLAMA_MODEL=qwen2.5:7b
```

### Commands

```powershell
corepack pnpm dev
corepack pnpm build
corepack pnpm lint
corepack pnpm test
corepack pnpm format:check
```

To run the web E2E smoke test:

```powershell
corepack pnpm --dir apps/web e2e
```

The Playwright browser runtime must be installed locally once with
`corepack pnpm --dir apps/web exec playwright install chromium`.

The API runs on `http://localhost:3000`; the web app runs on
`http://localhost:5173`.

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
