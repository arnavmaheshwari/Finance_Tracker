# Finance Tracker

**A local-first personal finance tracker for household budgets, accounts, investments, and reminders.**

Finance Tracker is a Windows-friendly web app built with React, NestJS, Prisma,
and Microsoft SQL Server. Financial records stay in your configured local
database. Optional AI features use a locally running Ollama model.

> This is a personal software project, not a financial institution or
> investment-advice service. It does not connect to banks or sync transactions
> automatically.

## Features

- **Transactions:** record debit and credit activity, categorize and filter
  entries, review monthly category totals, and export CSV.
- **Accounts and assets:** track savings balances and minimums, cash, Pluxee,
  credit-card limits, fixed deposits, mutual-fund holdings with manually
  synced MFapi.in NAV valuations, manually valued EPF, PPF, VPF, or custom
  assets, and insurance policy coverage. Mutual funds use cached units × NAV
  in net assets; funds without a cached NAV or units fall back to invested
  amount and are identified as estimates. Insurance sum insured is tracked
  separately and is not counted as net assets before a payout is received.
  Edit or remove savings accounts while retaining their historical
  transactions and transfers. Rearrange My Money panels with drag handles or
  arrow controls; panel order is saved per user.
- **Transfers:** move money between tracked bank accounts and record a
  description without treating the transfer as a new expense. Review transfer
  history, edit bank-to-bank transfers, or cancel them with balance adjustments.
- **Planning:** build a monthly plan with custom categories. Planned categories
  reduce the savings-salary remainder; Pluxee is shown separately.
- **Dashboard:** view spending for the current month or choose a calendar
  month, ISO week, year, day, or custom date range. The reminder count shows
  active reminders due now or overdue; upcoming reminders alert separately.
- **Reminders:** create recurring reminders, receive persistent in-app alerts
  for upcoming and overdue items, and review closed reminders with notes.
  Reminders and fixed-deposit maturities appear on the calendar.
- **AI Assistant:** use Ollama locally for spending insights and reviewed
  natural-language transaction proposals. Proposals match mentioned payment
  methods and bank accounts where possible, and remain editable—including
  category and date—before saving. Revise the description to request another
  suggestion or reject it without saving.
- **Interface:** responsive, collapsible navigation, light/dark themes, and
  consistent INR (₹) labels and formatting across amounts, charts, and
  spending insights.

## Technology

| Area          | Technologies                                    |
| ------------- | ----------------------------------------------- |
| Web           | React, TypeScript, Vite, Tailwind CSS, Recharts |
| API           | NestJS, TypeScript                              |
| Data          | Prisma ORM, Microsoft SQL Server                |
| AI (optional) | Ollama                                          |
| Tests         | Vitest, Testing Library, Playwright             |

## Requirements

- Windows 10/11
- Node.js 18 or newer with Corepack
- pnpm 9
- Microsoft SQL Server Express or Developer Edition
- Optional: Ollama and the `qwen2.5:7b` model

## Quick start

### 1. Install dependencies

Open PowerShell in the repository root:

```powershell
corepack enable
corepack pnpm install
Copy-Item .env.example .env
```

### 2. Configure secrets and services

Set distinct, randomly generated values for `JWT_ACCESS_SECRET` and
`JWT_REFRESH_SECRET` in `.env`. For example, generate a value with Node:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

Run the command twice to get two different values. Never commit `.env` or share
its contents.

Configure SQL Server to listen on TCP port `1433`, create a database named
`FinanceTracker`, and check the `DATABASE_URL` in `.env`. The example
configuration uses local Windows Authentication:

```text
sqlserver://localhost:1433;database=FinanceTracker;integratedSecurity=true;trustServerCertificate=true;encrypt=true
```

You can test the database connection with:

```powershell
sqlcmd -S localhost -d FinanceTracker -E -Q "SELECT 1;"
```

The local connection example trusts the SQL Server certificate. Do not reuse
that setting for an untrusted or remote database connection.

To enable AI features, install Ollama, download the configured model, and keep
Ollama running locally:

```powershell
ollama pull qwen2.5:7b
ollama list
```

The defaults in `.env.example` point to `127.0.0.1:11434`.

### 3. Apply database migrations

Run from the repository root after setting up `.env`:

```powershell
.\apps\api\node_modules\.bin\prisma.cmd migrate deploy --schema .\apps\api\prisma\schema.prisma
```

Back up an existing database before applying schema updates. Never use
`migrate reset` on a database containing financial records. The migrations add
reminder-alert/history and token-revocation support, plus the missing MFapi
scheme metadata and NAV-history table without deleting existing records.
Existing mutual-fund units and cached NAV fields are retained; they do not need
to be re-entered. They also add EPF/PPF/VPF/custom asset records and a per-user
My Money panel-layout table, plus insurance policy records.

### 4. Start the app

For regular desktop use, double-click `start-finance-tracker.bat`. It starts the
API and web app and opens the browser. Keep its window open while using the app;
close it or press **Ctrl+C** to stop the local servers. After restarting
Windows, run the same `.bat` file again. Before starting the apps, the launcher
waits up to two minutes for SQL Server from `DATABASE_URL` to accept a
connection, which allows the database service time to finish starting. VS Code
is not required.

To start manually instead:

```powershell
corepack pnpm dev
```

- Web app: <http://localhost:5173/>
- API status: <http://127.0.0.1:3000/api/auth/status>

On first use, select **First-run setup** in the app to create your own
administrator account. The optional development seed only adds generic payment
sources to an existing admin; it does not create a user or assign a default
password.

## Using the app

- **Transactions:** choose **Debit** for money out and **Credit** for money in.
  Link bank-backed payments to the account that was used.
- **My Money:** enter opening balances and maintain asset details. For each
  mutual fund, link the exact MFapi.in scheme (including plan and option), and
  maintain total units (up to 4 decimal places) and invested amount. Existing
  unit counts and cached NAV values are preserved. NAV sync is manual; no
  external NAV request runs on page load. Current values use cached units × NAV, and
  holdings without units or a cached NAV fall back to invested amount. Open a
  holding's NAV history on this page to fetch and cache its trend. Offline or
  failed syncs keep the last saved NAV visible. NAV data may be delayed or
  inaccurate; verify valuations in MyWealth.
  Add EPF, PPF, VPF, or custom assets with an optional provider/reference,
  contributions or invested amount, current value, and valuation date. These
  values are entered manually and current value contributes to Net assets.
  Never store account passwords, PINs, or full identity numbers in asset
  references or notes.
- **Monthly Plan:** enter salary estimates and add the categories you want to
  plan. A month with no saved plan reuses the most recent earlier plan without
  automatically saving or changing it; edits take effect only when you save.
  The Pluxee summary shows its salary separately. Record actual salary receipts
  as credit transactions separately.
- **Reminders:** add bills and recurring payments, then review their dates in
  the calendar. Upcoming reminders alert up to 24 hours ahead across app tabs;
  overdue reminders stay visible until you reschedule or close them. You can
  acknowledge an upcoming alert, snooze it for an hour, or add optional closing
  notes when closing a reminder. Closed reminders and notes remain in **Closed
  history**. Marking a recurring reminder Done advances only its current
  occurrence; closing it ends the series.
- **Quick add:** the transaction date defaults to today in India time and can
  be changed for back-dated entries.
- **AI Assistant:** generate monthly insights or describe a transaction and
  review the proposed entry before saving it. Include the payment method and
  bank (for example, “via UPI using ICICI Bank”). The proposed fields can be
  edited manually, the description can be revised and reviewed again, or the
  entire suggestion can be rejected.

## Security and privacy

The project has useful local-app controls, but it is **not hardened or audited
for public, internet-facing, or untrusted-LAN deployment**.

Implemented controls include:

- bcrypt password hashing and password-policy checks;
- short-lived access JWTs and randomly generated, hashed, rotating refresh
  tokens, with access tokens revoked after password changes, administrator
  password resets, and account deactivation;
- administrator-only user-management operations;
- authenticated API routes and per-user scoping for financial records;
- account and payment-source ownership checks for financial operations;
- loopback-only API binding, restricted local CORS origins, and a
  serializable first-admin transaction to prevent competing setup requests.

Important limitations:

- The API binds to `127.0.0.1`; first-run setup is unauthenticated only while
  the database has no users. Keep the app on a trusted computer and do not
  change the binding to expose it to an untrusted network.
- Browser tokens are stored in `localStorage`; a successful script injection
  in the app's origin could access them.
- The app does not configure HTTPS or application-level database-at-rest
  encryption. Do not expose it over a network without adding appropriate
  transport security and network restrictions.
- A password is included in the browser's login request so the API can verify
  it. Seeing it in your own browser's Network/DevTools panel is expected and
  cannot be prevented by the app; the API stores a bcrypt hash, not the
  submitted plaintext. The app binds to loopback and does not configure HTTPS,
  so do not expose it beyond this computer without adding transport security.
- Password recovery is a local administrator operation; the app does not send
  reset emails.
- Only the insights request sends aggregate spending data to Ollama. Natural-
  language transaction proposals send the text you enter to the configured
  Ollama host. The default host is local; only configure a trusted endpoint.
- The optional development seed only adds generic payment sources after an
  administrator has been created; it does not create a user or contain a
  default password.
- If an earlier version of the seed created a development administrator,
  change that account's password; this update does not rotate existing
  credentials.

Publishing this source repository does not require making a running instance
publicly reachable. Review the deployment and security limitations before
hosting it for other users.

## Ollama troubleshooting

The status indicator checks whether Ollama responds to `/api/tags` and has the
configured model installed. This confirms connectivity, but does not measure
how quickly the model can generate a response. The first request can take up to
three minutes while a 7B model loads; retry after confirming Ollama is running
and `ollama list` shows the configured model.

## Configuration

| Variable             | Purpose                         | Default          |
| -------------------- | ------------------------------- | ---------------- |
| `DATABASE_URL`       | Prisma connection to SQL Server | Local SQL Server |
| `JWT_ACCESS_SECRET`  | Access-token signing key        | Set in `.env`    |
| `JWT_REFRESH_SECRET` | Refresh-token signing key       | Set in `.env`    |
| `JWT_ACCESS_TTL`     | Access-token lifetime           | `15m`            |
| `JWT_REFRESH_TTL`    | Refresh-token lifetime          | `30d`            |
| `OLLAMA_HOST`        | Ollama host                     | `127.0.0.1`      |
| `OLLAMA_PORT`        | Ollama port                     | `11434`          |
| `OLLAMA_MODEL`       | Model used for AI features      | `qwen2.5:7b`     |
| `API_PORT`           | NestJS API port                 | `3000`           |
| `WEB_PORT`           | Vite web port                   | `5173`           |

## Development

Run the test suite, linters, and production builds:

```powershell
corepack pnpm test
corepack pnpm lint
corepack pnpm build
corepack pnpm format:check
```

Run the Playwright smoke tests after installing Chromium:

```powershell
corepack pnpm --dir apps/web exec playwright install chromium
corepack pnpm --dir apps/web e2e
```

## Data, backups, and limitations

The app does not connect to banks, calculate live mutual-fund NAV, or provide
investment advice. Keep independent backups of the SQL Server database,
especially before applying migrations or making bulk changes. Sample data is
not required; create your administrator through **First-run setup** and enter
your own records.

## License

No license file is currently included. Until a license is chosen and added,
the source remains under the default copyright terms; public visibility alone
does not grant permission to reuse it.
