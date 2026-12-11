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
| Frontend session state | Zustand persists tokens to browser `localStorage` |

The frontend has one Ant Design `ConfigProvider` at the app root. Theme and
typography tokens live in `lms-frontend/src/theme/design-tokens.ts`; shared
styles and the PeopleFlow blue palette are in `lms-frontend/src/index.css`.
Login, registration, and password-reset password fields have visibility
toggles. Authentication success messages use the shared Ant Design message
context; the login confirmation is triggered by the successful login mutation.

## 3. Backend architecture and request flow

Backend source is in `lms-backend/src/`.

```text
HTTP request
  → Pino request logger
  → Helmet and CORS
  → rate limiter
  → JSON parsing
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
- **Repositories** encapsulate database access for the User, Leave, and
  Holiday modules.
- **Schemas** validate input before it reaches business logic.
- **Middleware** handles authentication, validation, logging, rate limits, and
  centralized errors.

The Express app is assembled in
[`lms-backend/src/app.ts`](./lms-backend/src/app.ts). User routes are in
[`user.routes.ts`](./lms-backend/src/services/user/routes/user.routes.ts);
leave routes are in
[`leave.routes.ts`](./lms-backend/src/services/leave/routes/leave.routes.ts),
and holiday routes are in
[`holiday.routes.ts`](./lms-backend/src/services/holiday/routes/holiday.routes.ts).

Backend feature code lives under `src/services/{user,leave,holiday}/`.
Shared configuration, database setup, constants, middleware, and utilities
live under `src/common/`. This organizes the single Express application; it
does not create separately deployed services.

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
| `refresh_tokens` | Refresh-token records and revocation state | `id`, `user_id`, unique `token_hash`, `expires_at`, optional `revoked_at`, and timestamps/soft-delete field. The refresh API rotates these records; sign-out and account invalidation revoke them. |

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
`http://localhost:4000/v1`. The backend's environment schema defaults `PORT` to
`5000`; the checked-in development environment sets it to `4000`. When using
Docker Compose, the backend listens on and is published as port `4000`, so the
browser uses `http://localhost:4000/v1`.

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
| `POST` | `/v1/users/login` | Public, rate-limited | Sign in and receive access and refresh tokens |
| `POST` | `/v1/users/refresh` | Public, rate-limited | Rotate a refresh token and issue a new access token |
| `POST` | `/v1/users/logout` | Public, rate-limited | Revoke the supplied refresh token |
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

Login and registration return an access JWT (`token`), an opaque refresh token,
and its expiry (`refreshTokenExpiresAt`). The database stores only the SHA-256
hash of each refresh token. Refresh requests rotate tokens atomically; the
previous token cannot be reused. `JWT_EXPIRES_IN` controls access-token
duration, and `REFRESH_TOKEN_TTL_DAYS` controls refresh-token duration
(30 days by default). The frontend persists both tokens in browser
`localStorage`, automatically refreshes protected requests after an
access-token `401`, and revokes the refresh token on sign out. The backend
returns tokens in JSON instead of setting `HttpOnly` cookies, so these tokens
are JavaScript-accessible and vulnerable to theft if an XSS vulnerability is
present. Password changes, admin deactivation, and soft deletion revoke
outstanding refresh tokens.

Password reset tokens are stored as hashes, expire according to
`PASSWORD_RESET_TOKEN_TTL_MINUTES`, and are single-use. Email can use Nodemailer
SMTP password authentication or Gmail OAuth2. In development without SMTP
configuration, the reset link is written to the backend logs. The HTML email
uses PeopleFlow's blue-and-slate theme, a reset button, expiry and security
copy, and a fallback link that can be copied into a browser; a plain-text
alternative is also sent.

Profile-picture uploads accept one JPG, JPEG, or PNG file. The backend checks
the extension, MIME type, and file signature; the maximum size defaults to
2 MB and is configurable with `PROFILE_PICTURE_MAX_MB`. With the default local
driver, files are stored under `UPLOAD_DIR` (default `uploads`) and served
through `/uploads/...`; the database stores a storage key and the profile
response exposes `profilePictureUrl`. The profile page says “Upload photo”
when no image exists, “Change photo” when one exists, and disables Remove when
there is no image. Profile query/session state is updated so a new or removed
image appears wherever the user's avatar is shown. The S3 storage class is
currently a stub and is not ready for use.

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
themselves, another administrator, or an employee who still has pending leave
requests. Resolve pending requests first; the frontend displays the backend
explanation as a toast.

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
the request and associated balance history. A request must start and end in
the same calendar year because it is charged against one yearly balance.
Cross-year date ranges are rejected; submit separate requests for each year.
Unused leave balance is not automatically carried forward.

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

The employee account table reuses shared table, pagination, and error-display
components. It retains server-side search, role/status filters, pagination,
and row actions. A list-load error offers retry; a blocked employee deletion
shows the backend reason as a message rather than inline text under the table.

The employee's `/leave-requests` page displays requests in one table with
dates, leave type, working-day count, reason, status, and a cancel action for
pending requests only. The status filter and server-side pagination are
preserved, with one pagination control below the table.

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
validation, and API routes. The frontend persists the access and refresh
tokens in `localStorage`; the API request interceptor adds the access token as
a Bearer token.

### Signed-in employee pages

| Route | Page/features |
| --- | --- |
| `/` | Employee dashboard and navigation to leave features |
| `/profile` | Edit personal information, upload/replace/remove a profile picture, and change password; required form fields are marked |
| `/leave-requests` | View a filterable, paginated leave-request table and cancel pending requests |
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
tokens. The four auth screens share a compact responsive card layout. Login,
registration, and reset-password fields provide eye-icon password visibility
toggles. Registration and sign-out also show success feedback; the reset
email follows the same PeopleFlow visual theme.
In the profile form, full name and password-change fields are marked required;
position and experience remain optional.

## 8. Security and operational behavior

- Environment variables are validated at startup with Zod.
- Passwords are hashed with bcrypt; the API does not return password hashes.
- Protected requests validate JWTs and check current user status and role.
- Helmet adds standard security headers.
- CORS allows configured frontend origins only. It runs before the global
  rate limiter so preflight (`OPTIONS`) requests and rate-limited responses
  receive the appropriate CORS headers. `WHITE_LIST_URLS` must match the
  browser origin exactly (for example, `http://localhost:5173`).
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

### Docker Compose development setup

The workspace-root [`docker-compose.yml`](./docker-compose.yml) starts the
backend and frontend in development containers. It does not start PostgreSQL:
the backend connects to a PostgreSQL server running on the host at
`host.docker.internal:5432`. Create the `lms_db` database first and ensure its
credentials match the Compose variables.

From the workspace root in PowerShell, create the ignored environment files:

```powershell
Copy-Item .env.example .env
Copy-Item lms-backend\.env.dev.example lms-backend\.env.dev
```

Set the root `.env` PostgreSQL username, password, and database name to match
the host database; Compose uses those values to construct the backend
container's database URL. In `lms-backend\.env.dev`, replace placeholder values
with valid secrets; in particular, `JWT_SECRET` must be at least 32 characters.
That backend file supplies `NODE_ENV`, `PORT`, and `UPLOAD_DIR`. Compose
intentionally overrides only the backend's `DATABASE_URL` (for the
container-to-host database address) and `WHITE_LIST_URLS` (for the browser
origins used here). Set `PUBLIC_BASE_URL=http://localhost:4000` in the backend
env file so generated profile-picture URLs are reachable from the browser.
The frontend container receives
`VITE_API_ENDPOINT=http://localhost:4000/v1`, which takes precedence over a
frontend `.env` value in the container; that file is for running Vite directly
on the host.

Start both apps from the workspace root:

```powershell
docker compose up --build
```

Open `http://localhost:5173`; the API is exposed at
`http://localhost:4000` (also container port `4000`). On backend startup,
Compose's command generates the Prisma client, applies deployed migrations,
and starts the development server. Database migrations must be available and
the host PostgreSQL service must be ready before starting the backend.

The Compose setup does not create an administrator automatically. To seed one,
add `ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` to the ignored
`lms-backend\.env.dev` file, then run:

```powershell
docker compose exec backend npm run db:seed
```

Uploaded profile pictures are served at `/uploads/...` and kept in the
`backend_uploads` named volume, so they persist across container recreations
but do not appear in the host's `lms-backend\uploads` directory. This Compose
configuration is for local development (bind-mounted source and development
servers), not production.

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

For processes run directly on the host, the frontend API default is
`http://localhost:4000/v1`; the backend `.env.dev.example` sets `PORT=4000`
(the schema fallback is `5000`). Vite serves the frontend on port `5173`.
Configure the backend's `PORT` and frontend's `VITE_API_ENDPOINT` for the
actual backend address, and include the exact frontend origin (for example,
`http://localhost:5173`) in backend `WHITE_LIST_URLS`. For Docker Compose
addresses and commands, use the Docker Compose setup above.

## 10. Not implemented / current limitations

- The default quota setting affects new accounts only. There is no UI/API for
  scheduling future-year quota changes or adjusting existing users' quotas.
- The S3 storage adapter is currently a placeholder; profile-picture storage
  works with the local filesystem driver.
- A single leave request cannot span calendar years. Split such leave into
  separate requests that use each year's balance.
- There is no automatic carry-forward of unused leave balance or scheduled
  future-year quota adjustment process.
- There is no audit-log listing screen/API route in the current Express route
  registration, despite audit records being written for relevant operations.
- Vitest dependencies remain in the backend package, but the current working
  tree has no Vitest config/setup files or automated test source files.
- This is one deployable backend application with modular User, Leave, and
  Holiday features, not separately deployed microservices.

## 11. Developer walkthrough: how the code runs

This section explains the source in execution order. “Line by line” here means
each meaningful statement or code block is explained in order; imports,
repeated JSX props, and similar syntax are grouped so the guide explains what
the code does rather than reproducing every line of source. Use the linked
source files for the exact current implementation.

### 11.1 Backend startup and shared database client

Read [server.ts](./lms-backend/src/server.ts),
[app.ts](./lms-backend/src/app.ts), and
[prisma.config.ts](./lms-backend/src/common/database/prisma.config.ts) together:

1. `server.ts` imports the Express app, validated environment configuration,
   the Prisma service, and the logger. `SHUTDOWN_TIMEOUT_MS` bounds how long a
   graceful shutdown is allowed to wait.
2. The `Server` constructor saves the port and obtains
   `PrismaService.getInstance()`. The service is a lazy singleton: its first
   caller creates it; later callers in this Node process get the same service
   and `PrismaClient`.
3. `PrismaService` creates `PrismaPg` with `DATABASE_URL`, then passes that
   adapter into `PrismaClient`. The adapter uses the PostgreSQL driver pool;
   API requests share the client/pool instead of opening a new pool per
   request. Separate backend processes each have their own pool.
4. `Server.start()` calls `app.listen()` and registers signal and process-error
   handlers. On `SIGTERM`/`SIGINT`, it stops accepting HTTP requests, waits for
   in-flight requests to finish, calls `$disconnect()` to close Prisma's
   connections, and exits. The timeout prevents shutdown from hanging
   indefinitely.
5. `app.ts` creates the Express application. It installs request logging,
   then Helmet and CORS before rate limiting so preflight requests and
   rate-limited responses include CORS headers. JSON parsing and static
   `/uploads` serving follow. It mounts user routes at `/v1/users`, leave routes at
   `/v1/leaves`, and holiday routes at `/v1`; the centralized error handler
   and unmatched-route handler come last.
6. `common/config/env-config.ts` parses environment variables using
   `env-schema.ts` at
   startup. Invalid required configuration stops startup rather than allowing
   the server to run with missing settings.

### 11.2 One protected API request, from route to response

Follow a route in a feature's `*.routes.ts`, then its controller, service,
repository (if that module uses one), and schema:

1. A route matches the HTTP method and path, then lists middleware in execution
   order. `auth` verifies the bearer token and reloads the active user and role
   from the database. `checkUserRole` blocks non-admins on admin endpoints.
2. `validateRequest`, `validateParams`, or `validateQuery` runs the matching
   Zod schema. On success, parsed data is passed forward (query data is stored
   in `req.validatedQuery`); on failure, the request ends with a structured
   400 response.
3. The controller reads the authenticated user ID, validated input, and route
   parameters. It calls a service method and writes its result with the
   appropriate HTTP status. Errors are passed to Express using `next(error)`.
4. The service applies business rules and composes database operations. It
   uses a repository where the feature has one, or Prisma directly. Operations
   that must succeed or fail together are wrapped in a Prisma transaction.
5. The final middleware in `app.ts` formats known errors and hides internal
   details from the client. If no route matched, `unmatchedRoutes` returns
   404. Request and internal error details go to the server logger.

For examples, see
[auth.middleware.ts](./lms-backend/src/common/middleware/auth.middleware.ts),
[validation.middleware.ts](./lms-backend/src/common/middleware/validation.middleware.ts),
[api-error.middleware.ts](./lms-backend/src/common/middleware/api-error.middleware.ts),
[holiday.routes.ts](./lms-backend/src/services/holiday/routes/holiday.routes.ts), and
[holiday.controller.ts](./lms-backend/src/services/holiday/controllers/holiday.controller.ts).

### 11.3 User and profile-picture flows

The user feature is under `lms-backend/src/services/user/`.

- **Registration:** the route validates the body; `UserService.register`
  checks for an existing email, hashes the password with bcrypt, and asks
  `UserRepository` to create the account with its initial quota/balance
  history. It then issues a JWT. Public registration always creates a regular
  user, not an admin.
- **Login:** `UserService.login` finds the user and verifies the submitted
  password. If the valid account is inactive, it returns HTTP 403 with
  “Access denied. Your account is inactive. Please contact your administrator.”
  No token is issued. Active users receive access and refresh tokens. The
  frontend confirms sign-in through the shared Ant Design message context
  before the normal role-based route redirect.
- **Password reset:** the service generates a random raw token and stores only
  its SHA-256 hash with expiry and request metadata. The raw token is sent in
  the reset link. On reset, the backend hashes the submitted token, confirms
  it is still usable, hashes the new password, and completes the update and
  token-use operation through the repository.
- **Profile picture:** the upload middleware checks the file constraints and
  provides its buffer to the service. The service generates a unique storage
  key and saves the bytes through `StorageService`; it then updates the user's
  key in PostgreSQL. If the database update fails, the new, unreferenced file
  is removed. After a successful update, it attempts to remove the previous
  image. The public profile hides the storage key and returns a URL instead.
- **Storage abstraction:** `storage.factory.ts` selects a driver;
  `local-storage.service.ts` implements local disk storage and
  `s3-storage.service.ts` is currently a stub. Both follow the contract in
  `storage.types.ts`.

Key source files are
[user.service.ts](./lms-backend/src/services/user/services/user.service.ts),
[user.repository.ts](./lms-backend/src/services/user/repositories/user.repository.ts),
[user.routes.ts](./lms-backend/src/services/user/routes/user.routes.ts), and
[profile-picture-upload.middleware.ts](./lms-backend/src/services/user/middleware/profile-picture-upload.middleware.ts).
Schemas define accepted request shapes; `user.types.ts` carries service input
types, and `user-list.schema.ts` handles employee-list filtering/pagination.

### 11.4 Leave request and balance flow

The core implementation is in
[leave.service.ts](./lms-backend/src/services/leave/services/leave.service.ts),
[leave.repository.ts](./lms-backend/src/services/leave/repositories/leave.repository.ts),
and [working-days.ts](./lms-backend/src/services/leave/utils/working-days.ts):

1. `leave.routes.ts` applies authentication, admin-only decision middleware
   where applicable, and request/query validation from `leave.schema.ts` and
   `leave-list.schema.ts`.
2. The controller forwards the authenticated user, role, validated input, and
   request ID to `LeaveService`. It does not decide the number of working
   days or update balances itself.
3. For preview, the service fetches active, non-deleted holidays in the
   requested range and calls `calculateWorkingDays`. This shared function
   excludes weekends and holidays and returns the count plus exclusion
   details; preview does not save a request or check balance.
4. For submission, the service converts the API's date strings to UTC
   date-only values, checks same-year and half-day rules, then starts a
   database transaction. It locks the active user and yearly balance so
   competing submissions cannot both spend the same available days.
5. Inside the transaction it loads active holidays, calculates days with the
   same shared function, rejects zero-day results, checks overlapping pending
   or approved requests with half-day-aware rules, and verifies the closing
   balance.
6. If all checks pass, the transaction creates the pending request, moves the
   amount from closing to pending balance, and records both a balance ledger
   entry and audit records. Any thrown error rolls back all those writes.
7. Cancel, approve, and reject use the same principle: validate the current
   status, lock affected records, change request and balance state, then write
   ledger/audit history together. `Prisma.Decimal` keeps half-day arithmetic
   exact.

### 11.5 Holiday and calendar flow

The holiday module's route wiring, validation, response mapping, and database
queries are separated across
[holiday.routes.ts](./lms-backend/src/services/holiday/routes/holiday.routes.ts),
[holiday.schema.ts](./lms-backend/src/services/holiday/schemas/holiday.schema.ts),
[holiday.controller.ts](./lms-backend/src/services/holiday/controllers/holiday.controller.ts),
[holiday.service.ts](./lms-backend/src/services/holiday/services/holiday.service.ts),
and [holiday.repository.ts](./lms-backend/src/services/holiday/repositories/holiday.repository.ts).

- Public holiday lists and calendar routes require a valid session. Admin
  list, impact, create, update, delete, and bulk routes additionally require
  the `ADMIN` role.
- Schemas validate date strings, year/month, fields, IDs, list parameters, and
  the bulk array size. Services serialize database `DATE` values back to
  `YYYY-MM-DD` strings so time zones do not shift dates.
- Calendar service queries holidays and the authenticated user's overlapping
  pending/approved requests in parallel; the token-derived user ID scopes the
  leave query.
- Create/update/delete operations write audit records alongside the holiday
  change. Impact counts pending/approved leave that already includes a
  holiday date; it is a warning only and does not rewrite those requests.
- Bulk creation parses/validates each item and collects indexed errors before
  writing. It checks duplicates both within the request and against the
  database. The transaction rechecks for concurrent inserts, then writes each
  holiday and audit record together. Any item error or transaction failure
  means no batch items are committed.

### 11.6 Frontend boot, navigation, and API calls

Read the following files in order:
[main.tsx](./lms-frontend/src/main.tsx),
[App.tsx](./lms-frontend/src/App.tsx),
[provider.tsx](./lms-frontend/src/provider.tsx),
[routes/index.tsx](./lms-frontend/src/routes/index.tsx),
[api.ts](./lms-frontend/src/lib/api.ts),
[interceptors.ts](./lms-frontend/src/lib/interceptors.ts), and
[auth-store.ts](./lms-frontend/src/store/auth-store.ts).

1. `main.tsx` finds the HTML root, creates the React root, imports global CSS,
   and renders `App` in `StrictMode`.
2. `App.tsx` applies Ant Design theme tokens, Ant Design's app context (used
   for message/modal APIs), and `AppProvider`. The provider supplies the
   shared TanStack Query client; `RouterProvider` renders the route tree.
3. `routes/index.tsx` groups pages under public or private guards. Private
   pages render within `AppLayout`; the nested `AdminRoute` adds a frontend
   role-based navigation guard. These are UX guards only—the backend still
   authorizes every protected API request.
4. `api.ts` creates one Axios client with the configured base URL, JSON
   defaults, and timeout. It registers request and response interceptors once.
5. Before each request, `requestInterceptor` reads the latest token from
   Zustand and adds or removes the Authorization header. For `FormData`, it
   leaves the multipart boundary/content type to the browser. The response
   error interceptor attempts one refresh and retries eligible protected
   requests on `401`; it clears session if refresh fails and converts
   API/network failures to `ApiError`.
6. The auth store persists the access and refresh tokens in `localStorage`. The
   `PrivateRoute` also runs the current-user query; no token redirects to
   login, while a failed profile query shows retry/sign-out UI. Admin routes
   inspect the loaded user role before rendering admin pages.

### 11.7 Frontend feature/page data flow

Each feature generally separates:

1. `types/`: TypeScript shapes for requests and API data.
2. `validation/`: Yup schemas used by forms.
3. `services/`: Axios calls to backend endpoints and response unwrapping.
4. `hooks/`: TanStack Query reads and mutations; successful mutations
   invalidate affected query keys so data is refetched.
5. `pages/` or `components/`: UI, Formik form state, loading/error states,
   and calls to feature hooks.

Examples: login and password recovery live in
`lms-frontend/src/features/login/`; profile editing and pictures live in
`features/profile/`; leave and holiday data live in `features/leave/` and
`features/holiday/`; employee administration hooks/services/types live in
`features/admin/`. Routed application screens are in `src/pages/`, shared
route guards are in `src/routes/`, and the authenticated sidebar/header live
in `src/layouts/` and `src/components/`. Shared table and error components
are in `src/components/common/`; both employee accounts and personal leave
history use the shared table UI.

As an example, submitting leave runs from the Formik page to
`useSubmitLeaveMutation`, then to the leave service's Axios function. The API
interceptor attaches the token. On success, the mutation invalidates both
leave-request and balance queries; TanStack Query refreshes active consumers.
The backend independently validates and recalculates everything before
committing, so frontend previews and disabled dates are never treated as
security or correctness boundaries.

### 11.8 Source directory map

| Source area | Responsibility |
| --- | --- |
| `lms-backend/src/common/config/` | Environment parsing and validation |
| `lms-backend/src/common/database/` | Shared Prisma client/service |
| `lms-backend/src/common/constants/` | Shared configuration values and response messages |
| `lms-backend/src/common/middleware/` | Auth/roles, Zod validation, logging, security limits, and error responses |
| `lms-backend/src/common/utils/` | Token generation, HTTP errors, and pagination helpers |
| `lms-backend/src/services/user/` | Auth, profile, password recovery, employee administration, and storage adapters |
| `lms-backend/src/services/leave/` | Leave routes/controllers/repository, validation, business rules, workday calculation |
| `lms-backend/src/services/holiday/` | Holiday/calendar routes, validation, business rules, database query repository |
| `lms-frontend/src/features/` | Feature-specific API services, hooks, types, schemas, and auth/profile pages |
| `lms-frontend/src/pages/` | Dashboard, leave, balance, holiday, and admin screens |
| `lms-frontend/src/routes/` | Route table and public/private/admin guards |
| `lms-frontend/src/lib/` | Axios client/interceptors, API response helpers, query client, and utilities |
| `lms-frontend/src/store/` | Auth/session state and shared frontend state |
| `lms-frontend/src/components/common/` | Shared dynamic table, pagination configuration, and error display |
| `lms-frontend/src/components/`, `hooks/`, `layouts/`, `theme/` | Reusable UI, shared hooks, signed-in shell, and design tokens |

### 11.9 Where to start when changing a feature

For a backend change, start at its route, follow the controller call into the
service, then inspect the schema, repository, and Prisma models/migrations
that support it. For a frontend change, start at the route/page, follow the
hook into the feature service and types/schema, then check query invalidation
and route guards. For a behavior that crosses the API boundary, update both
sides and the relevant sections of this guide. Keep database migrations
additive and do not edit migrations that have already been applied.
