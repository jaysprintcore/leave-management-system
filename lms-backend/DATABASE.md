# LMS database

The backend uses Prisma with PostgreSQL. The Prisma models map to these nine tables:

- `users`
- `leave_quotas`
- `leave_balances`
- `leave_requests`
- `leave_balance_transactions`
- `audit_logs`
- `refresh_tokens`
- `holidays`
- `leave_policies`

All tables have `created_at`, `updated_at`, and nullable `deleted_at` columns. Leave-day values use `DECIMAL(7,2)` so the system can represent half days. Signup-created users default to the `USER` role; the first `ADMIN` should be added by a seed process, not public signup. `leave_policies` stores the admin-managed annual quota applied to newly created employee accounts.
Refresh-token records store only SHA-256 token hashes. Access tokens use
`JWT_EXPIRES_IN`; refresh tokens rotate on refresh and expire after
`REFRESH_TOKEN_TTL_DAYS` (2 days by default).

## Database setup

1. Create a PostgreSQL database and copy `.env.dev.example` to `.env.dev`.
2. Set `DATABASE_URL` to the connection URL for that database. Set `SHADOW_DATABASE_URL` if you use Prisma's shadow database for development migrations.
3. From `lms-backend`, run:

   ```sh
   npx prisma migrate dev
   npx prisma generate
   npm run db:seed
   npm run dev
   ```

The first migration creates the original starter's `User` and `Roles` tables. The LMS migration renames and transforms those tables into `users`, preserving IDs, email addresses, password hashes, active state, and recognized admin roles, then creates the seven leave-management tables. A later migration adds and initializes the admin-managed leave policy. Apply the migrations in order; do not edit an already-applied migration.

The `20261204140000_password_reset` migration adds nullable
`users.password_changed_at` and the `password_reset_tokens` table without
changing existing rows. On an existing database, back it up and run
`npx prisma migrate deploy` followed by `npx prisma generate` from
`lms-backend`. To roll back, first confirm no password-reset token records need
preserving, run
`prisma/migrations/20261204140000_password_reset/rollback.sql`, then mark the
migration rolled back with
`npx prisma migrate resolve --rolled-back 20261204140000_password_reset`.

Configure `FRONTEND_URL` and `PASSWORD_RESET_TOKEN_TTL_MINUTES` in the backend
environment. SMTP values may be omitted in development, where the link is
printed to the backend console. Gmail OAuth2 uses `SMTP_HOST=smtp.gmail.com`,
`SMTP_PORT=587`, `SMTP_USER`, `SMTP_OAUTH_CLIENT_ID`,
`SMTP_OAUTH_CLIENT_SECRET`, and `SMTP_OAUTH_REFRESH_TOKEN`; Nodemailer uses the
refresh token to obtain access tokens. The alternative `SMTP_PASS` setting is
supported for SMTP providers that use password authentication. Production
requires the SMTP host, port, user, sender, and `FRONTEND_URL`, plus either
`SMTP_PASS` or all three OAuth2 settings. Keep OAuth client secrets and refresh
tokens in the ignored `.env.dev` or your production secret manager; do not
commit them.

The `20261204113000_half_day_pagination` migration adds `leave_requests.day_type`
with `FULL` as the default for existing rows, enforces half-day date/day-count
checks, and adds indexes used by list queries. For an existing database, back
up first, then run `npx prisma migrate deploy` and `npx prisma generate` from
`lms-backend`. Prisma has no automatic down migrations. To roll back, first
confirm no half-day requests exist, run the migration's `rollback.sql`, then
mark it rolled back with `npx prisma migrate resolve --rolled-back
20261204113000_half_day_pagination` and restore the previous application
version.

Before seeding, set `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your ignored local `.env.dev`. The seed hashes the password and creates or updates the configured admin account. The password must satisfy the registration password policy. Do not put these credentials in `.env.dev.example` or commit them.

## Database-enforced rules

- Non-deleted email addresses are unique without regard to letter case; soft-deleted users release their email.
- A user can have one active quota and one active balance per year. Soft-deleted records do not block replacements.
- A leave request's employee must own its yearly balance. A ledger entry's optional leave request must belong to the same balance.
- Rejected requests require a non-empty rejection reason.
- Each leave request has a day type. `HALF_FIRST` and `HALF_SECOND` must use one date and exactly `0.5` days; all request days must be positive.
- A balance's closing value must equal `openingBalance + quota - used - pending`.
- The singleton leave policy stores the default annual quota; changing it does not alter existing balances.
- Password reset tokens store only SHA-256 hashes, expire after a configurable interval, and are single-use.

The active-only unique indexes use PostgreSQL partial indexes and are defined in the SQL migration because Prisma's schema does not describe those predicates. Keep those migration indexes in sync if you change the related models.

## Rules for the service layer

The schema does not calculate workdays or prevent date-overlap races by itself. Leave-day calculation must exclude weekends and active holidays, and requests must be checked for same-year dates and overlap with pending or approved requests. A half day is allowed only on a working day. Full-day requests conflict with any request on the same date; same-half requests conflict, but first-half and second-half requests can coexist. Approval, rejection, and cancellation must lock the balance/request rows and update the balance, request status, ledger, and audit log in one Prisma database transaction. Decimal arithmetic is used for fractional balance changes.

## Implemented API workflows

- `POST /v1/users/admin/users` accepts `{ "fullName", "email", "password" }` and creates a `USER` employee, the current-year quota and balance from the configured default, an initial ledger entry, and audit records in one transaction. `GET /v1/users/admin/users` returns a paginated, sortable list of non-deleted users; it accepts `page`, `limit`, `sort`, `order`, `search`, `isActive`, and `role`.
- `GET /v1/users/admin/users/:id` returns an employee and their current-year leave balance. `PATCH /v1/users/admin/users/:id/status` accepts `{ "isActive": boolean }` to activate or deactivate an account; deactivation revokes refresh tokens but does not soft-delete the account.
- `GET /v1/users/admin/leave-settings` returns the default annual quota. Admins update it with `PUT /v1/users/admin/leave-settings` and `{ "defaultAnnualQuota": 12 }`; changes apply to future employee accounts only.
- `POST /v1/users/register` creates a `USER` plus its current-year quota and balance using the configured default, with ledger and audit records, in one transaction. The initial setting is 12 days.
- `POST /v1/users/login` and `/v1/users/register` return `{ "token", "refreshToken", "refreshTokenExpiresAt" }`. `POST /v1/users/refresh` accepts `{ "refreshToken" }`, atomically revokes it and returns a rotated token pair. `POST /v1/users/logout` accepts the same body and revokes that refresh token; logout is idempotent.
- `DELETE /v1/users/:id` soft-deletes and deactivates an employee by setting `deleted_at` and `is_active`, revokes their refresh tokens, and audits the change; it never physically deletes records. Accounts with pending requests must be resolved first; administrators cannot delete themselves or another administrator through this endpoint.
- `GET /v1/leaves` returns paginated employee history or admin approval results; it accepts `page`, `limit`, `sort`, `order`, `status`, `startDate`, `endDate`, `year`, and admin-only `employeeId`. `GET /v1/leaves/balance?year=YYYY` returns the signed-in user's yearly balance.
- `POST /v1/leaves` accepts `{ "startDate", "endDate", "reason", "dayType"? }`, where `dayType` defaults to `FULL` and can be `HALF_FIRST` or `HALF_SECOND`. Half days count as `0.5`, must be on one working date, and use half-day-aware overlap rules. Full-day requests retain working-day counting. `POST /v1/leaves/:id/cancel` allows the owner to cancel only a pending request. Cancellation changes its status to `CANCELLED` and preserves the request and its audit/ledger history; it does not physically delete the record.
- `POST /v1/leaves/:id/approve` and `POST /v1/leaves/:id/reject` allow administrators to decide pending requests; rejection accepts `{ "reason" }` and requires it. The request, balance, transaction, and audit changes commit together.

Protected routes reload the user's active state and role from PostgreSQL; the role embedded in an old JWT is not used as the authorization source.

List responses keep the existing success/message/data shape and add top-level
`pagination` metadata: `page`, `limit`, `total`, `totalPages`, `hasNext`, and
`hasPrev`. List parameters default to page 1, limit 10, and created-time
descending; limits must be 1–100 and sort fields are endpoint-whitelisted.

Holiday records must currently be populated directly in the database. Holiday administration, quota changes, and yearly rollover APIs are not implemented yet.

Password reset uses `/v1/users/forgot-password`,
`/v1/users/reset-password/validate`, and `/v1/users/reset-password`. SMTP
configuration is optional outside production; development prints reset links
to the backend console when SMTP is not configured. Production requires SMTP
settings and `FRONTEND_URL`. Run old token cleanup manually or from cron with
`npm run cleanup:password-reset-tokens`; it removes expired tokens and used
tokens older than seven days.
