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

All tables have `created_at`, `updated_at`, and nullable `deleted_at` columns. Leave-day values use `DECIMAL(7,2)` so the system can represent partial days. Signup-created users default to the `USER` role; the first `ADMIN` should be added by a seed process, not public signup. `leave_policies` stores the admin-managed annual quota applied to newly created employee accounts.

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

Before seeding, set `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in your ignored local `.env.dev`. The seed hashes the password and creates or updates the configured admin account. The password must satisfy the registration password policy. Do not put these credentials in `.env.dev.example` or commit them.

## Database-enforced rules

- Non-deleted email addresses are unique without regard to letter case; soft-deleted users release their email.
- A user can have one active quota and one active balance per year. Soft-deleted records do not block replacements.
- A leave request's employee must own its yearly balance. A ledger entry's optional leave request must belong to the same balance.
- Rejected requests require a non-empty rejection reason.
- A balance's closing value must equal `openingBalance + quota - used - pending`.
- The singleton leave policy stores the default annual quota; changing it does not alter existing balances.

The active-only unique indexes use PostgreSQL partial indexes and are defined in the SQL migration because Prisma's schema does not describe those predicates. Keep those migration indexes in sync if you change the related models.

## Rules for the service layer

The schema does not calculate workdays or prevent date-overlap races by itself. Leave-day calculation must exclude weekends and active holidays, and requests must be checked for same-year dates and overlap with pending or approved requests. Approval, rejection, and cancellation must lock the balance/request rows and update the balance, request status, ledger, and audit log in one Prisma database transaction. These rules are enforced by the implemented APIs below.

## Implemented API workflows

- `POST /v1/users/admin/users` accepts `{ "fullName", "email", "password" }` and creates a `USER` employee, the current-year quota and balance from the configured default, an initial ledger entry, and audit records in one transaction. `GET /v1/users/admin/users` lists all non-deleted employees and their active state.
- `GET /v1/users/admin/users/:id` returns an employee and their current-year leave balance. `PATCH /v1/users/admin/users/:id/status` accepts `{ "isActive": boolean }` to activate or deactivate an account; deactivation revokes refresh tokens but does not soft-delete the account.
- `GET /v1/users/admin/leave-settings` returns the default annual quota. Admins update it with `PUT /v1/users/admin/leave-settings` and `{ "defaultAnnualQuota": 12 }`; changes apply to future employee accounts only.
- `POST /v1/users/register` creates a `USER` plus its current-year quota and balance using the configured default, with ledger and audit records, in one transaction. The initial setting is 12 days.
- `DELETE /v1/users/:id` soft-deletes and deactivates an employee by setting `deleted_at` and `is_active`, revokes their refresh tokens, and audits the change; it never physically deletes records. Accounts with pending requests must be resolved first; administrators cannot delete themselves or another administrator through this endpoint.
- `GET /v1/leaves` returns the signed-in employee's requests or pending requests for an administrator. `GET /v1/leaves/balance?year=YYYY` returns the signed-in user's yearly balance.
- `POST /v1/leaves` accepts `{ "startDate", "endDate", "reason" }` and submits a request after checking same-year dates, weekends/holidays, overlaps, and available balance. `POST /v1/leaves/:id/cancel` allows the owner to cancel only a pending request. Cancellation changes its status to `CANCELLED` and preserves the request and its audit/ledger history; it does not physically delete the record.
- `POST /v1/leaves/:id/approve` and `POST /v1/leaves/:id/reject` allow administrators to decide pending requests; rejection accepts `{ "reason" }` and requires it. The request, balance, transaction, and audit changes commit together.

Protected routes reload the user's active state and role from PostgreSQL; the role embedded in an old JWT is not used as the authorization source.

Holiday records must currently be populated directly in the database. Holiday administration, quota changes, and yearly rollover APIs are not implemented yet.
