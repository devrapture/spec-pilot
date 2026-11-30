# API configuration

The API reads its settings from environment variables and refuses to start
when one is missing or invalid.

## Behavior

1. On startup, `@nestjs/config` loads `apps/api/.env` if it exists. Variables
   already set in the environment take precedence over the file.
2. `validateEnvironment` checks the merged values, applies defaults and
   converts numbers.
3. If anything is wrong, startup stops with one error listing every problem.
   It is logged as JSON twice: at `error` by Nest's exception handler, then at
   `fatal` as "API failed to start". The process exits with code 1, and the
   API never listens with a bad configuration.
4. The rest of the app reads values through
   `ConfigService<Environment, true>`, typed by the `Environment` interface.

## Interfaces

| Interface | Detail | File |
| --- | --- | --- |
| `DATABASE_URL` | Required. Must be a `postgres://` or `postgresql://` URL | `apps/api/src/config/env.validation.ts` |
| `DATABASE_POOL_MAX` | Integer 1–100, default `10` | same |
| `NODE_ENV` | `development`, `test` or `production`, default `development` | same |
| `LOG_LEVEL` | Pino level, default `debug`, or `info` in production | same |
| `API_HOST` | Default `127.0.0.1` | same |
| `API_PORT` | Integer 1–65535, default `3001` | same |
| `.env` | Optional file in `apps/api/`, template in `.env.example` | `apps/api/src/app.module.ts` |

## Failure cases

- An unset or blank variable falls back to its default, except
  `DATABASE_URL`, which is required.
- Error messages name the variable and the rule it broke. They never include
  the value, so `DATABASE_URL` credentials cannot reach the logs.

## Verify by hand

```sh
cd apps/api
env -u DATABASE_URL LOG_LEVEL=loud API_PORT=abc pnpm exec nest start
```

Without a `.env` file, you should see JSON `error` and `fatal` lines that list
`DATABASE_URL is required.`, the `LOG_LEVEL` rule and the `API_PORT` rule, and
the process should exit with code 1.

## Known gaps

None
