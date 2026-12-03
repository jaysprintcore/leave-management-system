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

## Current API integration

The frontend is wired to `POST /users/login`, `POST /users/register`, and
`GET /users/profile`. The Axios request interceptor attaches the persisted
bearer token, and a `401` response clears the local session. Sign out clears
the frontend session because the backend does not currently expose a logout or
refresh-token endpoint.

The profile response includes the account role. After authentication,
administrators are routed to `/admin` and employees to the employee dashboard.
The UI role check is for navigation only; the backend must authorize all
protected operations.

Admin user creation/deactivation and leave approvals, along with leave
requests, balances, and holidays, are shown as unavailable until their backend
APIs are implemented. The UI does not display fabricated leave data.
