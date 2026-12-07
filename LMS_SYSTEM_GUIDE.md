# PeopleFlow LMS — System and API Guide

This guide describes the current implementation in `lms-backend` and
`lms-frontend`. It is an overview of the repository as it exists, not a promise
that features listed under “Not implemented” are available.

## 1. Product overview

PeopleFlow is a leave-management application for employees and administrators.
Employees can register or sign in, apply for leave, view requests and balances,
and cancel pending requests. Administrators can manage employee accounts,
review leave requests, and set the default annual leave quota for new accounts.

The project is a **modular monolith in a monorepo-style workspace**, not a
microservices deployment:

- `lms-backend/` is one Node.js API application.
- `lms-frontend/` is one React single-page application.
- The backend features share one PostgreSQL database and one deployment unit.
- User and Leave are separate backend feature modules, not independently
  deployed services.

```text
Browser
  └── React frontend (React Router + TanStack Query)
        └── HTTP/JSON requests with Bearer access token
              └── Express API (/v1)
                    ├── User feature
                    ├── Leave feature
                    ├── Authentication / validation / security middleware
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
| Forms and validation | React Hook Form, Yup |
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
- **Services** implement the leave and account rules.
- **Repositories** encapsulate user-related database queries.
- **Schemas** validate input before it reaches business logic.
- **Middleware** handles authentication, validation, logging, rate limits, and
  centralized errors.

The Express app is assembled in
[`lms-backend/src/app.ts`](./lms-backend/src/app.ts). User routes are in
[`user.routes.ts`](./lms-backend/src/features/user/routes/user.routes.ts);
leave routes are in
[`leave.routes.ts`](./lms-backend/src/features/leave/leave.routes.ts).

## 4. Database design

The Prisma schema is
[`lms-backend/prisma/schema.prisma`](./lms-backend/prisma/schema.prisma).
Migrations and setup details are documented in
[`lms-backend/DATABASE.md`](./lms-backend/DATABASE.md).

| Model/table | Purpose |
| --- | --- |
| `User` / `users` | Employee/admin identity, role, active state, password hash, soft deletion |
| `LeavePolicy` / `leave_policies` | Singleton-style default annual quota setting |
| `LeaveQuota` / `leave_quotas` | User quota values by year |
| `LeaveBalance` / `leave_balances` | Year-specific quota, opening, used, pending, and closing totals |
| `LeaveRequest` / `leave_requests` | Requested dates, day type, amount, status, reason, and decision reason |
| `LeaveBalanceTransaction` / `leave_balance_transactions` | Ledger of quota/balance changes associated with actors and requests |
| `AuditLog` / `audit_logs` | Recorded administrative and leave-related changes |
| `Holiday` / `holidays` | Dates excluded from working-day calculations |
| `PasswordResetToken` / `password_reset_tokens` | Hashed, expiring, single-use password recovery tokens |
| `RefreshToken` / `refresh_tokens` | Refresh-token storage model; a refresh API flow is not currently exposed |

Important relationships and rules:

- A user has a role (`USER` or `ADMIN`), account status, and related leave
  records.
- Leave amounts use PostgreSQL `DECIMAL(7,2)` so half-day values are exact.
- A request is linked to the employee’s leave balance.
- Balance transactions and audit records preserve history of important changes.
- Records are generally retained with `deletedAt` rather than physically
  removed.
- A full-day request counts working days, excluding weekends and configured
  holidays. A half-day must be a single working date and counts `0.5`.
- Full-day requests conflict with any overlapping request. First-half and
  second-half requests can coexist on the same date; duplicate half-days
  cannot.
- Leave dates must be within one calendar year.
- The quota settings screen edits the default assigned to new accounts. It
  does **not** change existing employee balances.
- The configured default is initialized to 12 days. Verify the current value
  in the admin Settings page or database; it may have been changed.

Leave balance changes and request decisions are implemented as database
operations so related request, balance, ledger, and audit changes can be kept
consistent.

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

List endpoints also include pagination metadata. Common pagination parameters
are `page` (default 1) and `limit` (default 10, maximum 100); each endpoint
restricts its supported sort fields. The error middleware returns suitable
HTTP status codes for validation, authorization, conflicts, and server errors.

Protected API calls use:

```http
Authorization: Bearer <access-token>
Content-Type: application/json
```

Authentication middleware verifies the token and reloads the user's active
account and role from PostgreSQL. Admin routes additionally check the
server-side role.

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

Registration accepts the frontend fields `firstName`, `email`, and `password`.
The backend stores the provided name as the user's full name. Public
registration cannot choose the `ADMIN` role.

Password reset tokens are stored as hashes, expire according to
`PASSWORD_RESET_TOKEN_TTL_MINUTES`, and are single-use. Email can use Nodemailer
SMTP password authentication or Gmail OAuth2. In development without SMTP
configuration, the reset link is written to the backend logs.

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
| `/leave-requests` | View leave request history and cancel pending requests |
| `/leave-requests/new` | Apply for full-day or first-/second-half leave |
| `/balances` | View annual leave balance |
| `/holidays` | Placeholder page; holiday calendar feature is not complete |

### Administrator pages

| Route | Page/features |
| --- | --- |
| `/admin` | Admin dashboard |
| `/admin/users` | Search/filter/paginate employee accounts; create via modal; view, activate/deactivate, or soft-delete employees |
| `/admin/users/:id` | Employee details and leave balance summary |
| `/admin/approvals` | Filter and paginate leave requests; approve or reject with a required reason |
| `/admin/settings` | Set the default annual quota for new accounts |

The authenticated layout includes a toggleable sidebar. The employee search
field is debounced before requesting the server. Query hooks use TanStack Query
for loading, caching, mutation, and cache invalidation; API calls are grouped
under login, leave, and admin feature services.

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
`FRONTEND_URL`, and `PASSWORD_RESET_TOKEN_TTL_MINUTES`.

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

- There is no holiday administration API or UI; holiday records need to be
  populated outside the application for leave calculations.
- `/holidays` is currently a coming-soon placeholder.
- The default quota setting affects new accounts only. There is no UI/API for
  scheduling future-year quota changes or adjusting existing users' quotas.
- A `RefreshToken` database model exists and account deactivation revokes
  stored tokens, but there is no refresh-token endpoint or frontend refresh
  flow in the current route set.
- There is no audit-log listing screen/API route in the current Express route
  registration, despite audit records being written for relevant operations.
- The configured Vitest tooling exists, but automated backend test files are
  not currently included according to the backend README.
- This is one deployable backend application with modular features, not
  separately deployed User and Leave microservices.

## 11. Main code locations

| Concern | Location |
| --- | --- |
| Backend app and middleware registration | `lms-backend/src/app.ts` |
| Backend route definitions | `lms-backend/src/features/user/routes/user.routes.ts`, `lms-backend/src/features/leave/leave.routes.ts` |
| User feature controllers/services/repository | `lms-backend/src/features/user/` |
| Leave feature controller/service | `lms-backend/src/features/leave/` |
| Auth, validation, security, and errors | `lms-backend/src/middleware/` |
| Prisma schema and migrations | `lms-backend/prisma/` |
| Database details and migration guidance | `lms-backend/DATABASE.md` |
| Frontend API services and query hooks | `lms-frontend/src/features/` |
| Frontend pages | `lms-frontend/src/pages/` and `lms-frontend/src/features/login/pages/` |
| Routing and route guards | `lms-frontend/src/routes/` |
| Authenticated shell/sidebar | `lms-frontend/src/layouts/app-layout.tsx` |
| API client and auth interceptors | `lms-frontend/src/lib/` |
| Ant Design tokens and shared styling | `lms-frontend/src/theme/design-tokens.ts`, `lms-frontend/src/index.css` |
