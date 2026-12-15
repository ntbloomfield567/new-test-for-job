# Electrical Technical Assessment Platform

A full-stack Next.js application for secure electrical technician assessments using Neon PostgreSQL.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECRET`, `CRON_SECRET`, and `ADMIN_SETUP_SECRET` to strong values.
3. Install dependencies:
   ```powershell
   npm install
   ```
4. Initialize the database and seed the 30 questions:
   ```powershell
   npm run db:init
   npm run db:seed
   ```
   Before deploying candidate deletion to an existing database, apply the additive
   audit-table migration to the intended database:
   ```powershell
   npm run db:migrate-admin-audit
   ```
5. Create the first administrator:
   ```powershell
   npm run db:create-admin
   ```
   This script prompts locally for credentials, or accepts `ADMIN_USERNAME` and `ADMIN_PASSWORD`.
6. To reset an existing active administrator's password, run:
   ```powershell
   npm run db:reset-admin
   ```
   Enter the administrator username and a new password at the hidden local prompts. Passwords must be at least 12 characters; the existing account is updated, not duplicated.
   For an explicitly confirmed development-only database, use this PowerShell command to allow passwords down to 10 characters:
   ```powershell
   $env:NODE_ENV = 'development'
   npm run db:reset-admin -- --allow-local-short-password
   ```
   Do not use this option for production or a database shared with a public deployment.

## Development

```powershell
npm run dev
```

Open `http://localhost:3000`.

## Deployment

Use a separate Neon project for production; do not point the public site at the existing development database. Create a fresh production database, use its pooled connection hostname (the host includes `-pooler`), and configure TLS with `sslmode=verify-full`. The application enforces certificate verification for Neon connections.

Configure these server-side environment variables in Vercel:

- `DATABASE_URL`
- `JWT_SECRET`
- `COOKIE_SECRET`
- `CRON_SECRET`
- `ADMIN_SETUP_SECRET`

Generate unique production secrets; do not copy values from `.env.local`. Never add a `NEXT_PUBLIC_` prefix to server secrets. `.env.example` contains placeholders only.

Before deploying code that uses shared rate limits, verify the production target with a local, ignored environment file containing the production variables. Confirm the database name and Neon endpoint match the Vercel Production `DATABASE_URL`; the SQL Editor may be showing a different database on the same Neon endpoint. After confirming the target, apply the additive migration:

```powershell
npm run db:check -- --env-file=.env.vercel-production.local
npm run db:migrate-rate-limits -- --env-file=.env.vercel-production.local
```

The migration command reports only the target host and database name, then verifies `public.api_rate_limits` on the same connection. The rate limiter and cleanup job schema-qualify this table as `public.api_rate_limits`. On a rate-limit database error, the server logs sanitized connection/schema diagnostics; never add connection strings, secret values, or request data to logs. If the confirmed target database is missing the broader application schema, `npm run db:init -- --env-file=.env.vercel-production.local` safely creates missing tables and default settings without dropping tables, truncating data, overwriting existing settings, seeding questions, or creating administrators. Do not run `db:seed` as part of schema initialization.

The shared limiter uses Vercel's `x-forwarded-for` address, stores only an HMAC of the client identifier, and allows up to 10 admin sign-in requests or 20 candidate registrations per IP per 15 minutes. Vercel Firewall rate limits are also recommended as an edge-level defense.

For a new production database, initialize the schema only after checking the target connection. Seed the 30 questions once and verify the active count; do not rerun seeding blindly because it updates the supplied question set and deactivates questions outside that set. Preserve the existing development database and its candidate/result data.

Create or reset the production administrator using a unique password of at least 12 characters. For a production database pulled to a local, ignored `.env.production.local` file, run `npm run db:reset-admin -- --env-file=.env.production.local`; the prompt is hidden and the script verifies the stored bcrypt hash. Never use the development-only short-password option in production.

The Hobby-compatible cron in `vercel.json` calls `/api/cron/finalize` daily at 00:00 UTC as a cleanup and fallback. Configure `CRON_SECRET` in Vercel. Exam deadlines do not depend on this schedule: the server checks each stored `expires_at` when a candidate loads, saves, or submits an exam, and the admin dashboard also finalizes overdue sessions.

Do not commit `.env.local` or secret values.
