# API health endpoint

The NestJS API answers a health request so other services, including the web
app, can tell whether it is running.

## Behavior

`GET /api/health` returns status 200 with the body `{ "status": "ok" }`. The
handler does not check any dependency, so a 200 means the process is up and
serving HTTP. It is not written to the request log, because health checks are polled often.

Every API route sits under the global `api` prefix, set in `main.ts`.

## Interfaces

| Interface | Detail | File |
| --- | --- | --- |
| `GET /api/health` | Returns `{ "status": "ok" }` | `apps/api/src/health.controller.ts` |
| `API_HOST` | Bind address, default `127.0.0.1` | `apps/api/src/config/env.validation.ts` |
| `API_PORT` | Port, default `3001` | `apps/api/src/config/env.validation.ts` |

## Failure cases

If the API is not running, the request fails to connect. There is no degraded
state: the endpoint either answers `ok` or does not answer.

## Verify by hand

```sh
pnpm --filter @spec-pilot/api dev
curl -s http://127.0.0.1:3001/api/health
```

You should see `{"status":"ok"}`.

## Known gaps

- The endpoint does not check the database. It reports that the process is
  up, not that it can serve queries.
- No automated test covers it.
