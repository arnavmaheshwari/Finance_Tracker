# Finance Tracker

Local, offline-first personal finance and expense tracker for a single household,
with support for up to four users.

## Features

- First-run administrator setup and protected JWT login
- Admin-managed users, password changes, deactivation, and password reset
- Debit/credit transactions, categories, sub-categories, payment sources, bulk entry,
  month/category/source filters, same-day grouping, monthly category totals, search,
  and CSV export; income and spending update tracked balances
- Monthly dashboard, spending trends, category/source charts, and heatmap data
- Recurring reminders, snooze, completion, an IST calendar, two-month recurrence,
  and a highlighted week before fixed-deposit maturities
- Mutual funds with editable invested amounts, editable/closable fixed deposits
  with maturity values,
  savings accounts with minimum-balance alerts, bank transfers, and credit-card
  repayments with editable limits and available-credit tracking
- Monthly salary estimates and user-defined planned-expense categories, with
  per-category Pluxee allocation and separate remaining balances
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

Apply checked-in migrations from the API package:

```powershell
corepack pnpm --dir apps/api exec prisma migrate deploy --schema prisma/schema.prisma
```

Back up an existing database before deploying an application update that changes
the schema. Do not use `migrate reset` for a database containing financial data.

### Development seed

The DEV-only seed creates an administrator only when the database has no
administrator. If one already exists, it reuses that account without changing
its identity or password. It ensures the default payment sources exist for that
administrator. It does not create sample transactions, reminders, or
investments, and does not run in production.

```powershell
$env:NODE_ENV='development'
corepack pnpm --dir apps/api prisma:seed
```

On a fresh database, the development login is:

```text
Email: dev@finance-tracker.local
Password: DevAdmin123!
```

Change this password immediately. The required password policy is at least 12
characters with uppercase, lowercase, and numeric characters. If you have
already replaced the development login, sign in with your own email and
password; rerunning the seed will not recreate the old development account.

The development login is the only administrator until you replace it. Do not
delete or deactivate it before creating and verifying another administrator.
Default payment sources can be edited in **Settings / Users**. The seed does not
contain real financial data.

## First sign-in and feature tour

If the database still has the development admin, use the development login
above. If you have replaced that identity, use your updated email instead. Do
not use **First-run setup** again once an admin exists. After signing in:

1. Open **Settings / Users** and change the development password. Never share
   your real password in chat.
2. Visit **Dashboard** for this month's totals and charts.
3. Use **Transactions** to record, filter, search, or export income and
   expenses. Select **Debit** for spending and **Credit** for income. UPI,
   debit-card, and bank-transfer entries also require the bank account to use;
   those entries update that account's balance. Edit generic payment sources in
   **Settings / Users** or add more before recording transactions.
4. Use **Reminders** for recurring bills and one-time transaction reminders.
   The calendar also shows fixed-deposit maturity dates and highlights the
   preceding week.
5. In **Settings / Users**, set opening balances for Pluxee, cash, or other
   tracked wallets. Their debit transactions reduce the available balance.
   Credit-card debit transactions increase the amount owed; use **My Money /
   Transfer** to pay the card from a bank account. Transfers require a
   description and do not create a second expense.
6. Use **My Money** for savings accounts, fixed deposits, and mutual-fund
   details. Update a mutual fund's cumulative invested amount after adding
   contributions; this does not track live NAV. Bank-to-bank transfers update
   both account balances.
7. Use **Monthly Plan** to enter salary estimates and add any planned-expense
   categories you need. A plan is an estimate only: record each salary as a
   **Credit** transaction when it is actually received to update balances.
8. **AI Assistant** is optional and requires Ollama running locally at
   `127.0.0.1:11434`.

## Password recovery

The local app does not send password-reset emails. An administrator can reset
another user's password from **Settings / Users** by setting a temporary
password; that user must then change it after signing in. If the sole
administrator forgets their password, double-click `recover-admin-password.bat`
on the computer that runs Finance Tracker, or run:

```powershell
corepack pnpm --dir apps/api auth:recover-admin
```

The local recovery command requires the repository's `.env` and database access.
It prompts for the administrator email and a temporary password without
displaying the password as you type. It revokes refresh sessions and requires
the administrator to change the temporary password after signing in. Passwords
must be at least 12 characters and include lowercase, uppercase, and a number.

## Credit-card limits

Set a card's limit when adding a **CREDIT_CARD** payment source, or edit it
later in **Settings / Users** if the issuer increases it. **My Money** shows the
limit and available credit. A purchase that exceeds the limit prompts a warning
but can still be saved; the app does not block the transaction.

The development seed contains six generic payment sources. It creates no
transactions or reminders, and no investments or transfers. Keep the
development admin until your own administrator account is ready; then remove
any development-only records you do not want.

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

For desktop use, double-click `start-finance-tracker.bat`. It starts the API and
web app in one PowerShell window and opens `http://localhost:5173/` once the web
app responds. Leave that window open while using the app; close it (or press
Ctrl+C) to stop the local servers. You do not need to open VS Code.

After a Windows restart, double-click the `.bat` again. This requires Node.js
and Corepack, the repository's dependencies and `.env`, and SQL Server to be
installed and running. For automatic start at sign-in, use the Task Scheduler
option below.

To start automatically after Windows sign-in:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\setup-windows-startup.ps1
```

This creates a hidden Windows Task Scheduler entry named `Finance Tracker`.
The app's server window may still need to remain open while you use the app.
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
`corepack pnpm --dir apps/api exec prisma migrate reset --schema prisma/schema.prisma`,
then optionally run `corepack pnpm --dir apps/api prisma:seed`. Never run the
seed in production.

Run `pnpm licenses list --long` to audit installed package license metadata before
new releases.
