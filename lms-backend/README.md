# Leave Management System Backend

This repository's backend is being adapted into a Leave Management System. The database schema, migration details, setup steps, and rules not enforced by the database are documented in [DATABASE.md](./DATABASE.md). Keep the future React app in a separate `lms-frontend` folder.

This is a backend built with Node.js, Express, TypeScript, and Prisma ORM. It follows modern best practices for API development, including strict type safety, structured error handling, security measures, and environment validation.

Designed to be modular and maintainable, the project features a clean architecture, making it easy to extend with new functionalities.

## ✨ Features

🛠️ Core Features\
✅ TypeScript – Fully typed backend for maintainability\
✅ Express.js – Lightweight and fast web framework\
✅ Prisma ORM – Type-safe database interactions
✅ PostgreSQL – Relational database\
\
🎯 Development & Code Quality\
✅ Feature-Based Structure – Each feature has its own folder, keeping everything related to a feature (routes, schemas, types, services, controllers, repositories) together for better maintainability and scalability\
✅ ESLint + Prettier – Code linting, formatting and autoformat on save\
✅ Zod Validation – Strict schema validation for request & environment variables\
✅ VSCode debugger\
\
🔐 Environment & Security\
✅ Environment Validation – Ensures required .env variables exist (Zod), fails fast on startup\
✅ Helmet & Security Headers – Protects against web vulnerabilities\
✅ CORS Whitelisting – `cors()` restricted to `WHITE_LIST_URLS`, not left open to any origin\
✅ Rate Limiting – Global limiter plus a stricter limiter scoped to `/login` and `/register`\
✅ Configurable JWT Expiry – `JWT_EXPIRES_IN` (defaults to a short-lived `1d`, not 30 days)\
✅ Structured Logging with Redaction – Pino redacts `authorization` headers and password fields\
\
⚡ API & Middleware\
✅ Request Validation – Uses Zod for body, params, and query validation\
✅ Error Handling Middleware – Centralized error handling with PostgreSQL error handling [(Ref)](https://www.prisma.io/docs/orm/reference/error-reference); internal error details are logged server-side but never leaked to the client\
✅ Unified Response Structure – Uses [uni-response](https://github.com/sushantrahate/uni-response) for consistent API responses\
\
🧪 Quality & CI/CD\
✅ Husky + Lint-Staged – Enforces pre-commit linting and formatting on staged files\
✅ GitHub Actions – Lint, format check, typecheck, and build run on every push/PR ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))\
✅ No automated test source files are currently included\
\
🛑 Server Management\
✅ Graceful Shutdown – Ensures proper cleanup of database & open connections during shutdown [(Ref)](https://github.com/sushantrahate/secure-nodejs-backend/tree/main/graceful-shutdown)

## 🛠️ Clean Architecture & Feature-Based Structure

### 📌 Clean Architecture & Framework-Agnostic Design

This project follows a feature-based modular structure, where each feature (e.g., user) has its own isolated folder containing everything related to that feature.

📂 Project Structure:

```bash
.github/
│── workflows/
│   ├── ci.yml       # Lint, format check, typecheck, test, build on push/PR
│── dependabot.yml   # Automated weekly dependency update PRs (npm + GitHub Actions)
prisma/
│── migrations/      # Prisma migration history
│── schema.prisma
src/
│── common/           # Shared code used across services
│   ├── config/       # Environment configuration and validation
│   ├── constants/    # Shared messages and configuration values
│   ├── database/     # Shared Prisma client
│   ├── middleware/   # Global Express middleware
│   ├── utils/        # Shared helper functions
│── services/
│   ├── user/         # User controllers, repositories, routes, schemas, services, storage, and types
│   ├── leave/        # Leave controllers, repositories, routes, schemas, services, and utilities
│   ├── holiday/      # Holiday controllers, repositories, routes, schemas, and services
│── app.ts            # Express app setup
│── server.ts         # Entry point
tsconfig.json          # Type-checking / IDE config
tsconfig.build.json     # Production build config (excludes tests, extends tsconfig.json)
vitest.config.mts       # Test runner config retained for future tests
vitest.setup.ts         # Test environment setup retained for future tests
LICENSE                 # MIT-0 (MIT No Attribution)
SECURITY.md             # Vulnerability reporting policy
CONTRIBUTING.md         # Contribution guidelines
```
### 📌 Layer-by-Layer Breakdown

### 1️⃣ Feature Modules (e.g., user/)

Each feature is self-contained, meaning everything related to users is inside `src/services/user/`.

🎯 Benefit:\
💡 You can easily add or remove features without affecting other parts of the app.

🔹 **No Cluttering, Even as the Project Grows Large –** The feature-based structure ensures that related files stay together, preventing scattered code.\
🔹 **Everything in One Place –** Developers can find all logic related to a feature (controllers, services, repositories, schemas) in a single folder, reducing confusion.\
🔹 **No Ambiguity in Large Systems –** Since each feature is self-contained, developers always know which controller, service, or repository to use, making onboarding and scaling easier.\
🔹 **Scalability & Maintainability –** Adding a feature means creating its own folder under `src/services/`, without modifying unrelated parts of the app.

### 2️⃣ Controllers (controllers/)

✅ Handles HTTP requests and responses\
✅ Calls the service layer for business logic\
✅ Only responsible for Express-specific logic

📄 Example: user.controller.ts

```ts
import { Request, Response } from "express";
import { UserService } from "../services/user.service";

export class UserController {
  private userService: UserService;

  constructor() {
    this.userService = new UserService();
  }

  async getUsers(req: Request, res: Response) {
    const users = await this.userService.getAllUsers();
    res.json({ success: true, data: users });
  }
}
```

### 🛠️ Why This Structure?\

Express-specific logic stays here (e.g., req, res)\
Business logic is in the service layer (so it’s framework-agnostic)

🎯 Benefit:\
💡 Can switch from Express to Fastify/NestJS by just changing the controllers.

### 3️⃣ Services (services/)

✅ Contains core business logic\
✅ Does NOT depend on Express or Prisma\
✅ Interacts with repositories for data retrieval\

📄 Example: user.service.ts

```ts
import { UserRepository } from "../repositories/user.repository";

export class UserService {
  private userRepository: UserRepository;

  constructor() {
    this.userRepository = new UserRepository();
  }

  async getAllUsers() {
    return await this.userRepository.getUsers();
  }
}
```

### 🛠️ Why This Structure?

- No dependency on Express or HTTP requests
- Calls repository for database access

🎯 Benefit:\
💡 Can be reused in a CLI app, background worker, or GraphQL API without changes.


### 4️⃣ Repositories (repositories/)

✅ Handles all database queries\
✅ Uses Prisma (or any ORM, easily replaceable)\
✅ Interacts only with services/, never controllers

📄 Example: user.repository.ts

```ts
import { prisma } from "@/config/prisma.config";

export class UserRepository {
  async getUsers() {
    return await prisma.user.findMany();
  }
}
```

### 🛠️ Why This Structure?

- Keeps database logic separate from business logic
- Easy to swap Prisma for another ORM (e.g., Drizzle, TypeORM)

🎯 Benefit:\
💡 Can change the database or ORM without affecting services/controllers.

### 5️⃣ Routes (routes/)

✅ Defines API endpoints\
✅ Maps controllers to Express routes

📄 Example: user.routes.ts

```ts
import { Router } from "express";
import { UserController } from "../controllers/user.controller";

const router = Router();
const userController = new UserController();

router.get("/", (req, res) => userController.getUsers(req, res));

export default router;
```

### 🛠️ Why This Structure?

- Controllers are injected into routes for better testability
- Only Express-dependent part is here

🎯 Benefit:\
💡 Can switch to NestJS, Fastify, or Hono by only changing routes & controllers.

### 6️⃣ Validation Schemas (schemas/)

✅ Uses Zod for request validation
✅ Completely framework-independent

📄 Example: user.schema.ts

```ts
import { z } from "zod";

export const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().optional(),
});
```

### 🛠️ Why This Structure?

- Schemas don’t depend on Express, so they can be used anywhere
- Validation logic is reusable (can be used in GraphQL, CLI, or workers)
- 
🎯 Benefit:\
💡 Easier to enforce validation rules across different application layers.

### 🛠️ Final Benefits Summary
<table>
  <thead>
    <tr>
      <th>Layer</th>
      <th>Purpose</th>
      <th>Benefit</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Controllers</strong></td>
      <td>Handle HTTP requests</td>
      <td>Framework-dependent, easily replaceable</td>
    </tr>
    <tr>
      <td><strong>Services</strong></td>
      <td>Business logic</td>
      <td>Framework-agnostic, reusable anywhere</td>
    </tr>
    <tr>
      <td><strong>Repositories</strong></td>
      <td>Database interactions</td>
      <td>Can switch ORM (Prisma, TypeORM, Drizzle)</td>
    </tr>
    <tr>
      <td><strong>Routes</strong></td>
      <td>Maps controllers to APIs</td>
      <td>Only responsible for Express routing</td>
    </tr>
    <tr>
      <td><strong>Schemas</strong></td>
      <td>Data validation</td>
      <td>Reusable validation logic across app</td>
    </tr>
  </tbody>
</table>

## 🔑 Environment Variables

Validated at startup by `src/common/config/env-schema.ts` — the app exits immediately if a required variable is missing or invalid. Copy `.env.dev.example` to `.env.dev` and fill in real values; **never commit `.env.dev`** (it's gitignored, but was accidentally committed early in this repo's history — rotate any secret you find there before reusing it).

| Variable              | Required | Default       | Notes                                                              |
| ---------------------- | -------- | ------------- | -------------------------------------------------------------------- |
| `NODE_ENV`             | No       | `development` | `development` \| `production` \| `test`                              |
| `PORT`                 | No       | `5000`        |                                                                        |
| `LOG_LEVEL`            | No       | `info`        | Pino level: `fatal`\|`error`\|`warn`\|`info`\|`debug`\|`trace`\|`silent` |
| `DATABASE_URL`         | Yes      | —             | PostgreSQL connection string                                          |
| `SHADOW_DATABASE_URL`  | No       | —             | Only needed for `prisma migrate dev`                                  |
| `JWT_SECRET`           | Yes      | —             | Minimum 32 characters                                                 |
| `JWT_EXPIRES_IN`       | No       | `1d`          | Any `jsonwebtoken` `expiresIn` value                                  |
| `WHITE_LIST_URLS`      | Yes      | —             | Comma-separated list of allowed CORS origins                          |

## Docker Compose (workspace development)

The workspace-level [`docker-compose.yml`](../docker-compose.yml) starts the
backend and frontend in development mode. It expects Docker Desktop and a
PostgreSQL server running on the host at port `5432`; PostgreSQL is **not**
started by Compose. Create the `lms_db` database first, and make its username,
password, and database name match the root `.env` values.

From the workspace root, create the Compose and backend environment files:

```powershell
Copy-Item .env.example .env
Copy-Item lms-backend\.env.dev.example lms-backend\.env.dev
```

Edit `.env` with the host PostgreSQL credentials; this root file is used by
Compose to build the container's database URL; keep only `POSTGRES_USER`,
`POSTGRES_PASSWORD`, and `POSTGRES_DB` there. Edit `lms-backend\.env.dev` and
replace placeholder secrets with valid values, including a `JWT_SECRET` of at
least 32 characters. This backend file provides the app settings, including a
`DATABASE_URL` for running the backend directly on your host, as well as
`NODE_ENV`, `PORT`, and `UPLOAD_DIR`. For the backend container, Compose
intentionally overrides only `DATABASE_URL` (so the container can reach host
PostgreSQL) and `WHITE_LIST_URLS` (for the browser origins used by this setup).
If your `.env.dev` has `POSTGRES_*` entries, remove them; those values belong
only in the root `.env` and are not read from the backend env file.

Start both applications from the workspace root:

```powershell
docker compose up --build
```

The backend is available at `http://localhost:4000` on the host (port `4000`
inside its container), and the frontend at `http://localhost:5173`. Set
`PUBLIC_BASE_URL=http://localhost:4000` in `lms-backend\.env.dev` so profile
picture URLs use the backend's browser-accessible origin. Uploaded images are
served under `/uploads` and stored in the `backend_uploads` named volume; they
will not appear in the host's `lms-backend\uploads` directory. On startup, the
backend container generates the Prisma client, runs `prisma migrate deploy`,
then starts the development server. Ensure the host PostgreSQL server and
database are available before starting Compose.

The admin account is not seeded automatically. To create it, add
`ADMIN_FULL_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` to
`lms-backend\.env.dev`, then run from the workspace root:

```powershell
docker compose exec backend npm run db:seed
```

Useful Compose commands, also run from the workspace root:

```powershell
docker compose logs -f backend frontend
docker compose down
```

The `backend_uploads` named volume preserves uploaded files when containers
are recreated. This development Compose setup uses bind-mounted source code
and is not a production deployment configuration.

## ✨ Setup from scratch

## ⚡ TypeScript & Development Dependencies Setup

```bash
mkdir express-ts-prisma && cd express-ts-prisma
npm init -y
```

```bash
npm install --save-dev typescript tsx nodemon @types/node tsc-alias
```

> Create `tsconfig.json`

## ⚡ Add Express, CORS, and .env Setup

```bash
npm install express cors dotenv
npm install --save-dev @types/express @types/cors
```

> Create `.env.dev` File from `.env.example`
> Create src/common/config/env-config.ts // Env Configuration file
> Create src/common/config/env-schema.ts // Schema for environment variables

## ⚡ ESLint, Prettier & Linting Plugins

```bash
npm install --save-dev eslint prettier @typescript-eslint/parser @typescript-eslint/eslint-plugin eslint-plugin-prettier eslint-plugin-node eslint-plugin-import eslint-plugin-simple-import-sort eslint-plugin-unicorn eslint-plugin-security eslint-config-prettier
```

> Create `eslint.config.js`

> Create `.prettierrc.json`

> Create `.prettierignore`

📌 Prettier will ignore these files & folders (same format as `.gitignore`).

> create `.vscode/settings.json` to Autoformat using Prettier on save

## ⚡ Setup Prisma & PostgreSQL

> Create Database and Shadow Database

> Update `.env.dev` File

```ini
DATABASE_URL="postgresql://dev_user:dev_password@localhost:5432/dev_db"
SHADOW_DATABASE_URL="postgresql://dev_user:dev_password@localhost:5432/dev_db_shadow"
```

### Install Prisma

```bash
npm install @prisma/client
npm install --save-dev prisma
```

### Initialize Prisma

```bash
npx prisma init
```

### Modify prisma/schema.prisma

```js
model User {
  id        String   @id @default(uuid())
  email     String   @unique
  name      String?
  createdAt DateTime @default(now())
}
```

### Run Migrations

```bash
npx prisma generate
npx prisma migrate dev --name init
```

## ⚡ Create Express Server

### Create `src/server.ts`

## ⚡ Setup Husky + Lint-Staged

```bash
npm install --save-dev husky lint-staged
```

### Enable Husky (v9+)

```bash
npx husky init
```

`npm install` runs this automatically via the `prepare` script:

```json
"scripts": {
  "prepare": "husky"
}
```

### Add Pre-commit Hook

`.husky/pre-commit`:

```sh
npx lint-staged
```

Modify `package.json`

```json
// Runs linters (ESLint, Prettier) only on staged files before committing.
"lint-staged": {
  "*.ts": ["eslint --fix", "prettier --write"]
}
```

> `.husky/_` is regenerated on every `npm install` and is gitignored — only `.husky/pre-commit` (and any other hook files you add) should be committed.

## ⚡ Add Scripts in package.json

```json
"scripts": {
    "prebuild": "npm run lint && npm run format:check && npm run typecheck",
    "build": "rimraf dist && tsc -p tsconfig.build.json && tsc-alias -p tsconfig.build.json",
    "start": "node dist/server.js",
    "dev": "nodemon --ext ts --exec tsx src/server.ts",
    "lint": "eslint . --ext .ts",
    "lint:fix": "eslint . --ext ts --fix",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "typecheck": "tsc --noEmit",
    "postinstall": "prisma generate",
    "prepare": "husky"
  }
```

> `build` uses `tsconfig.build.json` (which extends `tsconfig.json` and excludes `**/*.spec.ts` / `__tests__/`) so future test files never end up compiled into `dist`.

## ⚡ Run the Project

```bash
# Start Dev Server
npm run dev

# Lint Code
npm run lint
npm run lint:fix

# Format Code
npm run format
```

## ⚡ Automated Checks

There are currently no automated test source files. The Vitest configuration and dependencies remain available for future tests. Builds and CI run linting, formatting checks, type-checking, and compilation.

## ⚡ Security

```sh
npm i helmet express-rate-limit
```

Two rate limiters are configured in `src/common/middleware/security.middleware.ts` (values centralized in `src/common/constants/config.constants.ts`):

- `rateLimiter` — applied globally.
- `authRateLimiter` — a tighter limit applied only to `/login` and `/register`, to slow down credential stuffing.

CORS is restricted to `WHITE_LIST_URLS` (`app.use(cors({ origin: allowedURLs }))`) rather than left open to any origin.

## ⚡ Logger

```bash
npm install pino pino-pretty pino-http
```

> Don't install `@types/pino`, `@types/pino-http`, or `@types/pino-pretty` — those are deprecated stub packages; the real packages ship their own types.

Create `src/common/middleware/pino-logger.ts`. It exports:

- `logger` — the base Pino instance (with `redact` configured for `authorization` headers and password/token fields), for use outside request context (e.g. `server.ts`).
- `pinoLogger` — the `pino-http` middleware that attaches a request-scoped `req.log`.

Mount `pinoLogger` **before** `express.json()`/other middleware in `app.ts` so that requests failing during body parsing are still logged.

## ⚡ Constants

Shared, non-secret configuration values (rate-limit windows/maxes, bcrypt salt rounds) live in `src/common/constants/config.constants.ts`; user-facing message strings live in `src/common/constants/messages.ts`.

## ⚡ Middleware

## ⚡ Utils

## ⚡ CI/CD

`.github/workflows/ci.yml` runs on every push/PR to `main`: install → lint → format check → typecheck → build. It sets placeholder env vars (`DATABASE_URL`, `JWT_SECRET`, etc.) directly in the workflow so the pipeline doesn't depend on a real database or secrets.

`.github/dependabot.yml` opens weekly PRs for outdated npm packages (grouped into separate dev-/production-dependency PRs) and GitHub Actions versions. See the "A Note on Pinned Major Versions" section below before merging a major-version bump.

## ⚡ A Note on Pinned Major Versions

A few dependencies are intentionally held back from their newest major release because the surrounding ecosystem isn't ready yet — check before bumping further:

- **Prisma stays on the 6.x line.** Prisma 7 removes `datasource.url`/`shadowDatabaseUrl` from `schema.prisma` entirely in favor of a `prisma.config.ts` + driver-adapter (`@prisma/adapter-pg`) setup — a data-layer rewrite, not a drop-in bump.
- **ESLint stays on the 9.x line.** `eslint-plugin-import`'s peer range still caps at `^9`; `eslint-plugin-unicorn` is pinned to `65.0.1` (the last release supporting ESLint 9) since `70+` requires ESLint `>=10.4`.
- **TypeScript stays on the 5.x line.** TypeScript 7 is too new for confident `typescript-eslint`/`tsc-alias` compatibility.

If you upgrade any of these, re-run `npm run lint && npm run typecheck && npm run build` and fix what breaks before merging.

## 🤝 Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, the
verification commands to run before opening a PR, and project conventions.

## 🛡️ Security

Found a vulnerability? Please don't open a public issue — see
[SECURITY.md](SECURITY.md) for how to report it privately.

## 📄 License

Licensed under [MIT-0](LICENSE) (MIT No Attribution) — use it freely, no attribution
required.

If you liked it then please show your love by ⭐ the repo
