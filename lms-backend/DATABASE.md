# LMS database

The backend uses Prisma with PostgreSQL. The Prisma models map to these eight tables:

- `users`
- `leave_quotas`
- `leave_balances`
- `leave_requests`
- `leave_balance_transactions`
- `audit_logs`
- `refresh_tokens`
- `holidays`

All tables have `created_at`, `updated_at`, and nullable `deleted_at` columns. Leave-day values use `DECIMAL(7,2)` so the system can represent partial days. Signup-created users default to the `USER` role; the first `ADMIN` should be added by a seed process, not public signup.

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

The first migration creates the original starter's `User` and `Roles` tables. The LMS migration renames and transforms those tables into `users`, preserving IDs, email addresses, password hashes, active state, and recognized admin roles, then creates the seven leave-management tables. Apply the migrations in order; do not edit an already-applied migration.

Before seeding, set `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your ignored local `.env.dev`. The seed hashes the password and creates or updates the configured admin account. The password must satisfy the registration password policy. Do not put these credentials in `.env.dev.example` or commit them.

## Database-enforced rules

- Non-deleted email addresses are unique without regard to letter case; soft-deleted users release their email.
- A user can have one active quota and one active balance per year. Soft-deleted records do not block replacements.
- A leave request's employee must own its yearly balance. A ledger entry's optional leave request must belong to the same balance.
- Rejected requests require a non-empty rejection reason.
- A balance's closing value must equal `openingBalance + quota - used - pending`.

The active-only unique indexes use PostgreSQL partial indexes and are defined in the SQL migration because Prisma's schema does not describe those predicates. Keep those migration indexes in sync if you change the related models.

## Rules for the service layer

The schema does not calculate workdays or prevent date-overlap races by itself. Leave-day calculation must exclude weekends and active holidays, and requests must be checked for same-year dates and overlap with pending or approved requests. Approval, rejection, and cancellation must lock the balance/request rows and update the balance, request status, ledger, and audit log in one Prisma database transaction. Leave-management API flows are not part of this database-foundation milestone.
