# PeopleFlow LMS — System and API Guide

This guide describes the current implementation in `lms-backend` and
`lms-frontend`. It is an overview of the repository as it exists, not a promise
that features listed under “Not implemented” are available.

## 1. Product overview

PeopleFlow is a leave-management application for employees and administrators.
Employees can register or sign in, manage their profile and profile picture,
apply for leave, view requests and balances, and browse the holiday calendar.
Administrators can manage employee accounts, review leave requests, manage
holidays (including bulk upload), and set the default annual leave quota for
new accounts.

The project is a **modular monolith in a monorepo-style workspace**, not a
microservices deployment:

- `lms-backend/` is one Node.js API application.
- `lms-frontend/` is one React single-page application.
- The backend features share one PostgreSQL database and one deployment unit.
- User, Leave, and Holiday are backend feature modules, not independently
  deployed services.

```text
Browser
  └── React frontend (React Router + TanStack Query)
        └── HTTP requests (JSON and multipart uploads) with Bearer access token
              └── Express API (/v1)
                    ├── User feature (profile and profile-picture storage)
                    ├── Leave feature
                    ├── Holiday feature
                    ├── Authentication / validation / security middleware
                    ├── Storage adapter (local filesystem by default)
                    └── Prisma 7 + PostgreSQL
```

## 2. Technology

| Area | Current technology |
| --- | --- |
| Backend runtime and language | Node.js, TypeScript |
| HTTP API | Express 5 |
| Input validation | Zod |
| Database | PostgreSQL |
| ORM and migrations | Prisma 7 with `@prisma/adapter-pg` |
| Authentication | JWT Bearer access token; bcrypt password hashing |
| Logging and security | Pino, Helmet, CORS allowlist, express-rate-limit |
| Frontend | React 19, TypeScript, Vite |
| Routing and data fetching | React Router 7, TanStack Query 5 |
| Forms and validation | Formik, Yup |
| UI | Ant Design 6, Tailwind CSS 4 |
| Frontend session state | Zustand persisted to `sessionStorage` |

The frontend has one Ant Design `ConfigProvider` at the app root. Theme and
typography tokens live in `lms-frontend/src/theme/design-tokens.ts`; shared
styles and the PeopleFlow blue palette are in `lms-frontend/src/index.css`.

## 3. Backend architecture and request flow

Backend source is in `lms-backend/src/`.

```text
HTTP request
  → Pino request logger
  → rate limiter and Helmet
  → JSON parsing and CORS
  → route
  → authentication / role check (protected endpoints)
  → Zod body, path, or query validation
  → controller (HTTP request/response)
  → service (business rules and transactions)
  → repository / Prisma (database access)
  → unified JSON response
```

- **Routes** declare endpoints and apply middleware.
- **Controllers** translate HTTP requests and responses.
- **Services** implement account, leave, and holiday rules.
- **Repositories** encapsulate user- and holiday-related database queries;
  the leave service currently uses Prisma directly.
- **Schemas** validate input before it reaches business logic.
- **Middleware** handles authentication, validation, logging, rate limits, and
  centralized errors.

The Express app is assembled in
[`lms-backend/src/app.ts`](./lms-backend/src/app.ts). User routes are in
[`user.routes.ts`](./lms-backend/src/features/user/routes/user.routes.ts);
leave routes are in
[`leave.routes.ts`](./lms-backend/src/features/leave/leave.routes.ts), and
holiday routes are in
[`holiday.routes.ts`](./lms-backend/src/features/holiday/holiday.routes.ts).

## 4. Database design

The Prisma schema is
[`lms-backend/prisma/schema.prisma`](./lms-backend/prisma/schema.prisma).
Migrations and setup details are documented in
[`lms-backend/DATABASE.md`](./lms-backend/DATABASE.md).

### How to read the schema

Prisma models map to PostgreSQL tables; `@map` and `@@map` give the
snake_case database column/table names. For example, `LeaveRequest.startDate`
is stored as `leave_requests.start_date`. `id` is the primary key unless
otherwise noted. PostgreSQL enums constrain role, request status, day type,
experience category, and balance transaction type to the values listed below.

| Enum | Allowed values |
| --- | --- |
| `UserRole` | `USER`, `ADMIN` |
| `ExperienceCategory` | `ZERO_TO_THREE`, `THREE_TO_FIVE`, `FIVE_TO_TEN`, `TEN_PLUS` |
| `LeaveRequestStatus` | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED` |
| `LeaveDayType` | `FULL`, `HALF_FIRST`, `HALF_SECOND` |
| `BalanceTransactionType` | `REQUEST_SUBMITTED`, `REQUEST_APPROVED`, `REQUEST_REJECTED`, `REQUEST_CANCELLED`, `QUOTA_ADJUSTED`, `YEARLY_ROLLOVER` |

```text
User
 ├── LeaveQuota (employee's quota by year)
 ├── LeaveBalance (employee's calculated balance by year)
 │    ├── LeaveRequest (request is tied to the same employee's balance)
 │    │    └── LeaveBalanceTransaction (optional link to the request)
 │    └── LeaveBalanceTransaction (ledger entry)
 ├── LeaveBalanceTransaction (actor who caused the balance change)
 ├── AuditLog (actor who performed the recorded action)
 ├── PasswordResetToken
 ├── RefreshToken
 └── Holiday (optional creator)
```

`AuditLog.entityType` and `entityId` identify the affected record as generic
values rather than a foreign key. This lets one audit table record different
entity types, while `actorId` still refers to the user who performed the
action. `Holiday.createdById` is optional so a holiday can remain if its
creator is removed; the foreign key is set to null on physical user deletion.
Other business-history foreign keys use restrictive deletion so referenced
records cannot be physically removed accidentally.

### Tables and their responsibilities

| Table | What it stores | Fields and relationships |
| --- | --- | --- |
| `users` | Employee and administrator accounts | `id`, `full_name`, `email`, nullable `password_hash`, `position`, `experience_category`, `profile_picture_key`, `role`, `is_active`, `password_changed_at`, and timestamps/soft-delete field. User is the parent for quotas, balances, requests, tokens, audit actions, ledger actors, and created holidays. The database enforces case-insensitive uniqueness for non-deleted emails. |
| `leave_policies` | Default annual quota used when provisioning new accounts | `id` (defaults to `1`), `default_annual_quota` (`DECIMAL(7,2)`), and timestamps/soft-delete field. Designed as a singleton setting. Updating it does not rewrite existing quotas or balances. |
| `leave_quotas` | The quota assigned to a user for a year | `id`, `user_id`, `year`, `total_days` (`DECIMAL(7,2)`), and timestamps/soft-delete field. Belongs to a user. An active-only unique index permits one quota per user/year while allowing a soft-deleted quota to be replaced. |
| `leave_balances` | Yearly accounting totals for a user's leave | `id`, `user_id`, `year`, `quota`, `opening_balance`, `used`, `pending`, `closing_balance` (all `DECIMAL(7,2)`), and timestamps/soft-delete field. Belongs to a user and has requests and ledger entries. An active-only unique index permits one balance per user/year. |
| `leave_requests` | A leave application and its decision state | `id`, `user_id`, `balance_id`, `start_date`, `end_date` (PostgreSQL `DATE`), `day_type`, `days` (`DECIMAL(7,2)`), `reason`, `status`, optional `rejection_reason`, and timestamps/soft-delete field. A composite foreign key ensures the referenced balance belongs to that same user. |
| `leave_balance_transactions` | Append-style record of each balance/quota change | `id`, `balance_id`, optional `leave_request_id`, `actor_id`, `type`, `quota_change`, `opening_balance_change`, `used_change`, `pending_change`, `closing_balance_change` (all `DECIMAL(7,2)`), and timestamps/soft-delete field. If linked to a request, a composite foreign key ensures the request belongs to that balance. |
| `audit_logs` | Who changed what and the old/new values | `id`, `actor_id`, generic `entity_type`/`entity_id`, `action`, nullable JSONB `old_value`/`new_value`, and timestamps/soft-delete field. It links to the acting user, not directly to the affected entity. |
| `holidays` | Public or organization holidays | `id`, `date` (PostgreSQL `DATE`), `name` (`VARCHAR(100)`), optional `description` (`VARCHAR(255)`), `is_active`, optional `created_by_id`, and timestamps/soft-delete field. A partial unique index allows only one non-deleted holiday per date; the date index supports date/year lookups. |
| `password_reset_tokens` | Short-lived password recovery credentials | `id`, `user_id`, unique `token_hash`, `expires_at`, optional `used_at`, `request_ip`, `user_agent`, and `created_at`. Only the hash is stored; the raw token is not persisted. |
| `refresh_tokens` | Refresh-token records and revocation state | `id`, `user_id`, unique `token_hash`, `expires_at`, optional `revoked_at`, and timestamps/soft-delete field. The model exists, but a refresh API flow is not currently exposed. |

Most tables include `created_at`, `updated_at`, and nullable `deleted_at`.
`password_reset_tokens` is an exception: it has `created_at`, `expires_at`,
and `used_at` instead, because token lifecycle is handled by expiry and
single-use state rather than soft deletion.

### Leave balance model and data flow

The schema separates the **policy**, **assigned quota**, **balance**, and
**history**:

1. `leave_policies.default_annual_quota` is the admin-managed default for
   future employee creation.
2. Registration or admin-created account setup copies that default into the
   employee's year-specific `leave_quotas` and `leave_balances`.
3. A `leave_requests` row records the request, its dates, status, and the
   number of working days calculated for it.
4. `leave_balance_transactions` records the numerical changes caused by
   submission, approval, rejection, cancellation, quota adjustment, or yearly
   rollover. `audit_logs` separately record who performed important actions
   and the before/after values.

The intended balance equation is:

```text
closingBalance = openingBalance + quota - used - pending
```

All day amounts use `DECIMAL(7,2)` rather than floating-point values, so
half-days such as `0.5` remain exact. Related request, balance, ledger, and
audit writes are performed in transactions where the workflow requires them
to remain consistent.

### Important schema constraints and service rules

- Database constraints protect referential integrity: leave requests cannot
  point at another employee's balance, and ledger request links must match
  the ledger's balance.
- PostgreSQL partial unique indexes enforce one active quota and balance per
  user/year, case-insensitive active email uniqueness, and one non-deleted
  holiday per date. These partial-index predicates are in SQL migrations
  because Prisma schema syntax does not express them.
- Leave amounts and request-day constraints are stored in the database, but
  the service still calculates working days, checks balance and overlap rules,
  and validates same-year date ranges.
- Full-day requests count working days, excluding weekends and active,
  non-deleted holidays. A half-day must be one working date and counts `0.5`.
  Full-day requests conflict with overlapping requests. First-half and
  second-half requests may coexist on the same date; duplicate half-days may
  not.
- Soft deletion retains historical records. A deleted holiday can be
  re-created for the same date, and inactive or deleted holidays do not affect
  new leave calculations. Changing a holiday does not rewrite existing
  requests or balances.
- Profile-picture image bytes live in the configured storage driver. The
  database stores the storage key on `users`, not the image itself; the API
  returns a URL for the image.
- The default annual quota is initially 12 days. It can be changed, so check
  the current value in Admin Settings or in the database rather than assuming
  it remains 12.

## 5. API conventions

Base path: `/v1`.

The frontend uses `VITE_API_ENDPOINT`, defaulting to
`http://localhost:4000/v1`. The backend's `PORT` defaults to `5000`, so configure
the frontend endpoint to match the port used by the running backend.

Most responses use a common structure similar to:

```json
{
  "success": true,
  "message": "Operation completed",
  "data": {}
}
```

Paginated list endpoints include pagination metadata. Common pagination
parameters are `page` (default 1) and `limit` (default 10, maximum 100); each
endpoint restricts its supported sort fields. Holiday lists are ordered by
date and are not paginated. The error middleware returns suitable HTTP status
codes for validation, authorization, conflicts, and server errors.

Protected API calls use:

```http
Authorization: Bearer <access-token>
Content-Type: application/json
```

Authentication middleware verifies the token and reloads the user's active
account and role from PostgreSQL. Admin routes additionally check the
server-side role.

The profile-picture upload endpoint uses `multipart/form-data` rather than
JSON. Its single file field is named `picture`; normal JSON endpoints use
`application/json`.

## 6. Implemented API endpoints

### Health

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Basic API response |
| `GET` | `/heartbeat` | Public | Health/heartbeat check |
| `GET` | `/v1/users/` | Public | User feature heartbeat |

### Authentication and account recovery

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/v1/users/register` | Public, rate-limited | Register a regular employee account |
| `POST` | `/v1/users/login` | Public, rate-limited | Sign in and receive a JWT access token |
| `POST` | `/v1/users/forgot-password` | Public, rate-limited | Request a reset link; response avoids disclosing whether an email exists |
| `GET` | `/v1/users/reset-password/validate?token=...` | Public, rate-limited | Check whether a reset token is valid |
| `POST` | `/v1/users/reset-password` | Public, rate-limited | Set a new password with a valid token |
| `GET` | `/v1/users/profile` | Signed in | Read the current user profile |
| `PATCH` | `/v1/users/profile` | Signed in | Update profile fields (name, position, experience category) |
| `POST` | `/v1/users/profile/picture` | Signed in, upload-rate-limited | Upload or replace the current user's profile picture |
| `DELETE` | `/v1/users/profile/picture` | Signed in | Remove the current user's profile picture |
| `POST` | `/v1/users/change-password` | Signed in | Change password; the user must sign in again afterward |

Registration accepts the frontend fields `firstName`, `email`, and `password`.
The backend stores the provided name as the user's full name. Public
registration cannot choose the `ADMIN` role.

Password reset tokens are stored as hashes, expire according to
`PASSWORD_RESET_TOKEN_TTL_MINUTES`, and are single-use. Email can use Nodemailer
SMTP password authentication or Gmail OAuth2. In development without SMTP
configuration, the reset link is written to the backend logs.

Profile-picture uploads accept one JPG, JPEG, or PNG file. The backend checks
the extension, MIME type, and file signature; the maximum size defaults to
2 MB and is configurable with `PROFILE_PICTURE_MAX_MB`. With the default local
driver, files are stored under `UPLOAD_DIR` (default `uploads`) and served
through `/uploads/...`; the database stores a storage key and the profile
response exposes `profilePictureUrl`. The current image is replaced or removed
when requested; profile query/session state is updated so the new image appears
wherever the user's avatar is shown. The S3 storage class is currently a stub
and is not ready for use.

Upload the image as a multipart form field named `picture`; let the HTTP client
set the multipart boundary:

```http
POST /v1/users/profile/picture
Authorization: Bearer <access-token>
Content-Type: multipart/form-data

picture: <JPG, JPEG, or PNG file>
```

### Employee administration

All `/v1/users/admin/...` endpoints require an authenticated administrator.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/v1/users/admin/users` | List employees with pagination, name/email search, role, active-state, and sorting filters |
| `POST` | `/v1/users/admin/users` | Create an employee account |
| `GET` | `/v1/users/admin/users/:id` | Read employee details and current balance information |
| `PATCH` | `/v1/users/admin/users/:id/status` | Activate or deactivate an account |
| `DELETE` | `/v1/users/:id` | Soft-delete an employee account |
| `GET` | `/v1/users/admin/leave-settings` | Read the default annual quota |
| `PUT` | `/v1/users/admin/leave-settings` | Update the default quota for newly created accounts |

Employee list query parameters include `page`, `limit`, `sort`, `order`,
`search`, `isActive`, and `role`. `role` may be `USER`, `ADMIN`, or `ALL`;
the default is `USER`. Search is intended for employee name or email.

The quota update body is `{ "defaultAnnualQuota": 12 }` (the numeric value is
an example). Deactivation revokes active refresh-token records. Deletion is a
soft delete and retains history; administrators are protected from deleting
themselves or another administrator through this endpoint.

### Leave management

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/v1/leaves` | Signed in | List the current user's requests; administrators can list approval results |
| `GET` | `/v1/leaves/balance?year=YYYY` | Signed in | Read the signed-in user's balance for a year |
| `GET` | `/v1/leaves/preview?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&dayType=FULL` | Signed in | Preview working days and excluded weekends/holidays without saving or checking balance |
| `POST` | `/v1/leaves` | Signed in | Submit a full- or half-day leave request |
| `POST` | `/v1/leaves/:id/cancel` | Request owner | Cancel an eligible pending request |
| `POST` | `/v1/leaves/:id/approve` | Administrator | Approve a pending request |
| `POST` | `/v1/leaves/:id/reject` | Administrator | Reject a pending request with a reason |

Leave list query parameters include `page`, `limit`, `sort`, `order`, `status`,
`startDate`, `endDate`, `year`, and (for administrators) `employeeId`.
Administrators can query approval results; the frontend defaults to pending
requests.

Example request:

```json
{
  "startDate": "2026-12-10",
  "endDate": "2026-12-10",
  "dayType": "HALF_FIRST",
  "reason": "Personal appointment"
}
```

`dayType` accepts `FULL`, `HALF_FIRST`, or `HALF_SECOND`, and defaults to
`FULL`. Rejection accepts `{ "reason": "..." }`. Request creation validates
dates, calculates working days, checks balance and overlap rules, and records
the request and associated balance history.

### Holiday management and calendar

Holiday dates are sent and returned as `YYYY-MM-DD` strings, backed by a
PostgreSQL `DATE` column to avoid timezone shifts. Holiday dates must be within
the current UTC year minus one through the current UTC year plus two. Names are
trimmed and must be 2–100 characters; descriptions are optional and limited to
255 characters.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/v1/holidays?year=YYYY` | Signed in | List active, non-deleted holidays for a year; defaults to the current year |
| `GET` | `/v1/holidays?upcoming=5` | Signed in | List the next 1–20 active holidays from today; `year` and `upcoming` cannot be combined |
| `GET` | `/v1/calendar?year=YYYY&month=M` | Signed in | Return active holidays and only the signed-in user's overlapping pending/approved leave |
| `GET` | `/v1/admin/holidays?year=YYYY` | Administrator | List holidays including inactive entries for management |
| `GET` | `/v1/admin/holidays/impact?date=YYYY-MM-DD` | Administrator | Count pending/approved leave requests that include the date |
| `POST` | `/v1/admin/holidays` | Administrator | Create a holiday |
| `PUT` | `/v1/admin/holidays/:id` | Administrator | Update a holiday's date, name, description, or active status |
| `DELETE` | `/v1/admin/holidays/:id` | Administrator | Soft-delete a holiday |
| `POST` | `/v1/admin/holidays/bulk` | Administrator | Create up to 100 holidays atomically |

Holiday create body:

```json
{
  "date": "2026-12-25",
  "name": "Christmas",
  "description": "Optional note"
}
```

Bulk creation uses the same item fields:

```json
{
  "holidays": [
    { "date": "2026-12-25", "name": "Christmas" },
    { "date": "2026-12-31", "name": "Year-end holiday" }
  ]
}
```

The bulk endpoint validates every item and detects repeated or existing
non-deleted dates before writing. It creates all entries and their audit logs
in one transaction; any invalid item or date conflict means nothing is saved.
The response reports `createdCount`, while errors include item indexes and
messages. The admin page accepts one line per holiday in
`YYYY-MM-DD, Holiday name` format and can read a CSV file into its preview.
Invalid preview rows are skipped by the frontend; only valid rows are sent.

Editing, deactivating, or deleting a holiday does not alter existing leave
requests or balances. Before an admin makes those changes, the UI checks the
impact endpoint and warns how many pending or approved leave requests already
include the date. Active, non-deleted holidays affect only new leave
calculations.

The calendar response contains:

```json
{
  "holidays": [{ "id": "…", "date": "2026-12-25", "name": "Christmas" }],
  "myLeaves": [
    {
      "id": "…",
      "startDate": "2026-12-10",
      "endDate": "2026-12-10",
      "dayType": "FULL",
      "status": "APPROVED",
      "days": 1
    }
  ]
}
```

Calendar leaves are filtered by the user ID in the access token; the response
does not include other employees' requests or leave reasons. The leave-preview
endpoint uses the same calculation as submission and returns `workingDays` and
excluded dates with reason `WEEKEND` or `HOLIDAY` (including the holiday name
when applicable). It does not check balances or save a request.

## 7. Frontend pages and features

Frontend routes are configured in
[`lms-frontend/src/routes/index.tsx`](./lms-frontend/src/routes/index.tsx).

### Public/authentication pages

| Route | Page |
| --- | --- |
| `/login` | Sign in |
| `/register` | Create an employee account |
| `/forgot-password` | Request a password reset email |
| `/reset-password` | Validate reset token and set a new password |

These pages share a branded auth layout and reuse existing auth services,
validation, and API routes. The frontend stores the access token in
`sessionStorage`; the API request interceptor adds it as a Bearer token.

### Signed-in employee pages

| Route | Page/features |
| --- | --- |
| `/` | Employee dashboard and navigation to leave features |
| `/profile` | Edit personal information, upload/replace/remove a profile picture, and change password |
| `/leave-requests` | View leave request history and cancel pending requests |
| `/leave-requests/new` | Apply for leave and preview working-day exclusions before submitting |
| `/balances` | View annual leave balance |
| `/holidays` | Calendar of holidays and the signed-in user's pending/approved leave; holiday list for the selected year |

### Administrator pages

| Route | Page/features |
| --- | --- |
| `/admin` | Admin dashboard |
| `/admin/users` | Search/filter/paginate employee accounts; create via modal; view, activate/deactivate, or soft-delete employees |
| `/admin/users/:id` | Employee details and leave balance summary |
| `/admin/approvals` | Filter and paginate leave requests; approve or reject with a required reason |
| `/admin/settings` | Set the default annual quota for new accounts |

Administrators also get holiday controls on `/holidays`: add, edit, activate or
deactivate, and soft-delete holidays; check the impact on existing leave
requests; and bulk-upload holiday rows. The bulk modal accepts CSV text or a
file with one `YYYY-MM-DD, Holiday name` row per holiday, previews row errors,
and submits up to 100 valid rows per request. Split larger imports into
multiple uploads.

The employee dashboard shows the next five upcoming holidays and links to
`/holidays`. The leave form previews working days and excluded weekends or
holidays after date/day-type selection. Its date picker disables weekends and
known holidays as a convenience; the backend remains authoritative.

The authenticated layout includes a toggleable sidebar. The employee search
field is debounced before requesting the server. Query hooks use TanStack Query
for loading, caching, mutation, and cache invalidation; API calls are grouped
under login, profile, leave, holiday, and admin feature services. New and
updated frontend forms use Formik with Yup validation.

The application uses a consistent blue brand palette based on `#0EA5E9`, a
system sans-serif font stack, and centralized Ant Design theme/typography
tokens. The four auth screens share a compact responsive card layout.

## 8. Security and operational behavior

- Environment variables are validated at startup with Zod.
- Passwords are hashed with bcrypt; the API does not return password hashes.
- Protected requests validate JWTs and check current user status and role.
- Helmet adds standard security headers.
- CORS allows configured frontend origins only.
- Global and authentication-specific rate limits are configured.
- Pino provides structured request logging and redaction for sensitive fields.
- Errors pass through centralized middleware; internal database error details
  are logged rather than intentionally exposed to clients.
- The server handles termination signals and closes the Prisma connection
  during graceful shutdown.
- Admin credentials are provisioned with the Prisma seed using
  `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`; do not commit real
  environment values.

See `lms-backend/.env.dev.example` for the variable names expected by the
backend. Key settings include `DATABASE_URL`, `JWT_SECRET`,
`WHITE_LIST_URLS`, `PORT`, SMTP credentials or OAuth2 settings, `MAIL_FROM`,
`FRONTEND_URL`, `PASSWORD_RESET_TOKEN_TTL_MINUTES`, `STORAGE_DRIVER`,
`UPLOAD_DIR`, `PROFILE_PICTURE_MAX_MB`, and `PUBLIC_BASE_URL`. In production,
set `PUBLIC_BASE_URL` to the backend's public origin so generated local-upload
URLs resolve correctly.

## 9. Local setup

Prerequisites: Node.js/npm, PostgreSQL, and a configured local environment.

### Backend

From `lms-backend/`:

```sh
npm install
# Configure ignored .env.dev using .env.dev.example
npx prisma migrate dev
npx prisma generate
npm run db:seed
npm run dev
```

For an already-deployed environment, back up the database and use
`npx prisma migrate deploy` rather than development migration commands. Read
`lms-backend/DATABASE.md` before applying or rolling back migrations.

### Frontend

From `lms-frontend/`:

```sh
pnpm install
# Set VITE_API_ENDPOINT if the backend is not at the configured default
pnpm dev
```

The frontend API default is `http://localhost:4000/v1`, while the backend
defaults to port `5000`. Configure `VITE_API_ENDPOINT` or `PORT` so they agree.

## 10. Not implemented / current limitations

- The default quota setting affects new accounts only. There is no UI/API for
  scheduling future-year quota changes or adjusting existing users' quotas.
- The S3 storage adapter is currently a placeholder; profile-picture storage
  works with the local filesystem driver.
- A `RefreshToken` database model exists and account deactivation revokes
  stored tokens, but there is no refresh-token endpoint or frontend refresh
  flow in the current route set.
- There is no audit-log listing screen/API route in the current Express route
  registration, despite audit records being written for relevant operations.
- The configured Vitest tooling exists, but automated backend test files are
  not currently included according to the backend README.
- This is one deployable backend application with modular User, Leave, and
  Holiday features, not separately deployed microservices.

## 11. Main code locations

| Concern | Location |
| --- | --- |
| Backend app and middleware registration | `lms-backend/src/app.ts` |
| Backend route definitions | `lms-backend/src/features/user/routes/user.routes.ts`, `lms-backend/src/features/leave/leave.routes.ts`, `lms-backend/src/features/holiday/holiday.routes.ts` |
| User profile and picture upload | `lms-backend/src/features/user/`, `lms-backend/src/services/storage/` |
| Leave feature controller/service | `lms-backend/src/features/leave/` |
| Holiday feature controller/service/repository/validation | `lms-backend/src/features/holiday/` |
| Auth, validation, security, and errors | `lms-backend/src/middleware/` |
| Prisma schema and migrations | `lms-backend/prisma/` |
| Database details and migration guidance | `lms-backend/DATABASE.md` |
| Frontend API services and query hooks | `lms-frontend/src/features/` |
| Frontend pages | `lms-frontend/src/pages/`, `lms-frontend/src/features/login/pages/`, `lms-frontend/src/features/profile/pages/` |
| Routing and route guards | `lms-frontend/src/routes/` |
| Authenticated shell/sidebar | `lms-frontend/src/layouts/app-layout.tsx` |
| API client and auth interceptors | `lms-frontend/src/lib/` |
| Ant Design tokens and shared styling | `lms-frontend/src/theme/design-tokens.ts`, `lms-frontend/src/index.css` |
