# Leave Management System — Frontend

React, TypeScript, and Vite frontend for the Leave Management System. It uses
TanStack Query for API state, Zustand for the authenticated session, Axios for
HTTP requests, Tailwind CSS for styling, and Ant Design for selected controls.

## Run locally

From this directory:

```sh
pnpm install
pnpm dev
```

Set `VITE_API_ENDPOINT` in `.env` to the backend API base URL. The default is
`http://localhost:4000/v1`; `.env.example` contains this setting.

Useful checks:

```sh
pnpm build
pnpm lint
```

## Docker Compose

The workspace-level [`docker-compose.yml`](../docker-compose.yml) runs the
frontend and backend in development containers. From the workspace root,
prepare the root Compose environment file and backend environment file (the
backend README has the full setup details):

```powershell
Copy-Item .env.example .env
Copy-Item lms-backend\.env.dev.example lms-backend\.env.dev
docker compose up --build
```

Open the frontend at `http://localhost:5173`. In this Compose setup, the
browser-facing API URL is `http://localhost:4000/v1`; Compose sets
`VITE_API_ENDPOINT` for the frontend container, overriding any value from
`lms-frontend/.env`. That frontend env file is for running Vite directly on the
host. The backend listens on and is published as port `4000`. Set
`PUBLIC_BASE_URL=http://localhost:4000` in `lms-backend/.env.dev` so uploaded
profile pictures resolve in the browser. Image files are persisted in the
backend's `backend_uploads` Docker volume, not in the host source directory.
PostgreSQL must already be running on the host at port `5432`; Compose does not
start a database container.

## Current API integration

The frontend is wired to `POST /users/login`, `POST /users/register`,
`POST /users/refresh`, `POST /users/logout`, and `GET /users/profile`. The
backend stores only hashed refresh tokens and rotates them on refresh. The
frontend persists the access and refresh tokens in browser `localStorage`
through Zustand, automatically refreshes and retries protected requests after a
`401`, and revokes the refresh token on sign out. The backend returns tokens in
JSON instead of setting `HttpOnly` cookies, so browser storage is
JavaScript-accessible and vulnerable to token theft if an XSS vulnerability is
present.

The profile response includes the account role. After authentication,
administrators are routed to `/admin` and employees to the employee dashboard.
The UI role check is for navigation only; the backend must authorize all
protected operations.

The admin workspace uses `GET/POST /users/admin/users` and `DELETE /users/:id`
to create employees and soft-delete employee accounts. Employee rows include a
status switch and a details view with the current-year leave balance. Admins can
read and update the default account quota with `GET/PUT /users/admin/leave-settings`.
Admin-created and self-registered employees receive that quota in a current-year
balance; changes apply to future accounts only. Employees can submit and cancel pending
requests through `/leaves`; cancellation is available only before an
administrator decides the request, and the cancelled request remains in
history. Administrators can approve or reject pending requests.
`GET /leaves/balance?year=YYYY` returns the signed-in user's balance.

Holiday management, quota changes after employee creation, and yearly rollover
are not implemented yet. Leave-day calculations use active holiday rows already
stored in the database.
