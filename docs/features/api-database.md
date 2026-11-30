# API database access

The API connects to PostgreSQL through one shared node-postgres pool and
gives feature modules a typed Drizzle ORM database.

## Behavior

1. `DatabaseModule` creates one `pg` pool from `DATABASE_URL` when the app
   starts. The pool opens connections lazily, on the first query, so startup
   does not wait for the database.
2. It wraps the pool in a Drizzle database built from
   `src/database/schema/`, with `snake_case` column naming, and provides it
   under the `DATABASE` injection token. The pool itself is not exported.
3. Every request uses the same pool and database instance.
4. On `SIGTERM` or `SIGINT`, Nest runs its shutdown hooks. The module waits
   for checked-out connections to be released, closes the pool and logs
   "PostgreSQL pool closed".
5. The schema changes only through Drizzle Kit commands. The API never
   migrates or pushes the schema on startup.

## Interfaces

| Interface | Detail | File |
| --- | --- | --- |
| `DatabaseModule` | Import it in a feature module | `apps/api/src/database/database.module.ts` |
| `DATABASE` | Injection token for the `Database` type | `apps/api/src/database/database.constants.ts` |
| `Database` | `NodePgDatabase<typeof schema>` | `apps/api/src/database/database.types.ts` |
| Schema | Tables exported from `schema/index.ts`. There are none yet | `apps/api/src/database/schema/index.ts` |
| Pool settings | `max` from `DATABASE_POOL_MAX`, 30s idle timeout, 5s connect timeout, `application_name` `spec-pilot-api` | `apps/api/src/config/database.config.ts` |
| `db:generate`, `db:migrate`, `db:push`, `db:studio`, `db:check` | Drizzle Kit scripts | `apps/api/package.json`, `apps/api/drizzle.config.ts` |

## Failure cases

- **Database down at startup:** the API still starts. The first query fails at
  once if the connection is refused, or after the 5-second connect timeout if
  the host does not answer.
- **Idle connection dropped** (for example on a database restart): the pool
  logs `Idle PostgreSQL client error` at `error` and replaces the connection
  on the next query. The process does not crash.
- **`DATABASE_URL` missing or not a PostgreSQL URL:** startup stops. See
  [api-configuration.md](api-configuration.md).

## Verify by hand

With PostgreSQL running and `DATABASE_URL` set in `apps/api/.env`:

```sh
pnpm --filter @spec-pilot/api db:check
pnpm --filter @spec-pilot/api db:migrate
pnpm --filter @spec-pilot/api dev
```

`db:check` and `db:migrate` should finish without errors. While the API runs,
`SELECT application_name FROM pg_stat_activity` should not list
`spec-pilot-api` until a query runs, because the pool connects lazily. Stop
the API with Ctrl+C and you should see "PostgreSQL pool closed".

## Known gaps

- No feature uses the database yet, so no query runs in normal use.
- The health endpoint does not check the database. A readiness check is a
  follow-up.
- With `NODE_ENV=development`, the "PostgreSQL pool closed" line is usually
  lost on Ctrl+C: pino-pretty writes from a worker thread that has not flushed
  when Nest re-raises the signal. The pool still closes, and JSON logs keep
  the line.
