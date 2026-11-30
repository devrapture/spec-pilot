# Spec Pilot

TypeScript monorepo with pnpm workspaces and Turborepo.

| Workspace | Stack | Local URL |
| --- | --- | --- |
| `apps/web` | TanStack Start, React, Vite | http://127.0.0.1:3000 |
| `apps/api` | NestJS, Drizzle ORM, PostgreSQL, Pino | http://127.0.0.1:3001/api/health |

The web app checks the NestJS health endpoint from a TanStack Start server function. The home page displays the result.

## Development

Use Node.js 24.15+ on the 24.x line or Node.js 26+, with pnpm 12. The API needs a PostgreSQL database.

```sh
pnpm install --frozen-lockfile
cp apps/api/.env.example apps/api/.env   # then set DATABASE_URL
pnpm --filter @spec-pilot/api db:migrate
pnpm dev
```

Turborepo starts both apps in watch mode. To start one workspace, run `pnpm --filter @spec-pilot/api dev` or `pnpm --filter @spec-pilot/web dev`.

## Build and run

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm start
```

The production command runs the compiled NestJS API and the TanStack Start Node server built by Nitro. TanStack Start regenerates `apps/web/src/routeTree.gen.ts` when you run the web app or build it.

`pnpm test` runs the API's Jest tests. They do not need a database.

## Configuration

Set environment variables in your shell, or put the API's variables in `apps/api/.env` (see [`apps/api/.env.example`](apps/api/.env.example)). A variable set in the shell overrides the same one in `.env`. Never commit `.env`; Git ignores it.

| Variable | Used by | Purpose | Default |
| --- | --- | --- | --- |
| `DATABASE_URL` | API, Drizzle Kit | PostgreSQL connection string. **Required.** | none |
| `DATABASE_POOL_MAX` | API | Maximum connections in the pool (1–100) | `10` |
| `NODE_ENV` | API | `development`, `test` or `production` | `development` |
| `LOG_LEVEL` | API | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` | `debug`, or `info` in production |
| `API_HOST` | API | Address the NestJS API binds to | `127.0.0.1` |
| `API_PORT` | API | Port the NestJS API binds to | `3001` |
| `API_URL` | Web | API origin used by the web server | `http://127.0.0.1:3001` |
| `HOST` | Web | Production web server bind address | `0.0.0.0` |
| `PORT` | Web | Production web server port | `3000` |

The API validates its variables at startup. If any is missing or invalid, it logs every problem and exits before it listens. Error messages name the variable but never print its value.

For example, to move the API to port 4001, run `API_PORT=4001 API_URL=http://127.0.0.1:4001 pnpm dev`.

## Database

The API uses PostgreSQL through [Drizzle ORM](https://orm.drizzle.team) and node-postgres. Tables are defined in `apps/api/src/database/schema/`, and migrations are written to `apps/api/drizzle/`. Run these from the repository root:

| Command | What it does |
| --- | --- |
| `pnpm --filter @spec-pilot/api db:generate` | Write a migration for schema changes. No database needed. |
| `pnpm --filter @spec-pilot/api db:migrate` | Apply pending migrations to `DATABASE_URL`. |
| `pnpm --filter @spec-pilot/api db:push` | Push the schema directly, without a migration. Local development only. |
| `pnpm --filter @spec-pilot/api db:studio` | Open Drizzle Studio to browse the database. |
| `pnpm --filter @spec-pilot/api db:check` | Check that the migration files are consistent. No database needed. |

The API never changes the schema when it starts. In production, run `db:migrate` as a deploy step before starting the new version. Commit generated migrations, and never edit one that has been applied: write a new migration instead.

To use the database in a feature module, import `DatabaseModule` and inject the `DATABASE` token:

```ts
constructor(@Inject(DATABASE) private readonly db: Database) {}
```

The API shares one connection pool across all requests and closes it when the process receives `SIGTERM` or `SIGINT`.

## Logging

The API logs with [Pino](https://getpino.io) through `nestjs-pino`, including Nest's own startup and error logs.

- **Format:** with `NODE_ENV=development`, logs are colored single lines from `pino-pretty`. In `test` and `production`, they are JSON lines for a log collector.
- **Level:** set by `LOG_LEVEL`.
- **Requests:** each finished request logs one line with the method, path (without the query string), status code and `responseTime` in milliseconds. 5xx responses log at `error` and 4xx at `warn`. `GET /api/health` is not logged.
- **Request IDs:** the API reuses an incoming `x-request-id` header if it is up to 128 letters, digits, `.`, `_`, `:` or `-`, and otherwise generates a UUID. It returns the ID in the `x-request-id` response header and adds it to every log line for that request as `req.id`.
- **Redaction:** request and response bodies and headers are not logged. Fields such as `authorization`, `cookie`, `password`, `token`, `apiKey`, `secret` and `connectionString` are replaced with `[Redacted]` if they are passed to a log call.

`pino-pretty` is a dev dependency. Run production with `NODE_ENV=production` so the API does not try to load it.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Run `pnpm lint`, `pnpm typecheck` and `pnpm build` before you push; `pnpm lint:fix` fixes formatting. Feature behavior is documented in [docs/features/](docs/features/README.md).
