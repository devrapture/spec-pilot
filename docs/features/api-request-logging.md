# API request logging

The API writes structured logs with Pino, including one line per finished
HTTP request, tagged with a request ID.

## Behavior

1. Nest's logger is replaced with `nestjs-pino`, so Nest's startup messages,
   errors and every `Logger` call go through Pino.
2. For each request, the API reuses a safe incoming `x-request-id` header or
   generates a UUID, and sets it on the response's `x-request-id` header.
3. When the response finishes, Pino logs one line with `req.id`,
   `req.method`, `req.path` (without the query string), `res.statusCode`
   and `responseTime` in milliseconds. Logs written while handling the
   request carry the same `req.id`.
4. The completion line is logged at `error` for 5xx responses or a thrown
   error, `warn` for 4xx, and `info` otherwise.
5. `GET /api/health` is not request-logged.

## Interfaces

| Interface | Detail | File |
| --- | --- | --- |
| `x-request-id` | Request and response header | `apps/api/src/config/logger.config.ts` |
| `LOG_LEVEL` | Minimum level logged | `apps/api/src/config/env.validation.ts` |
| `NODE_ENV` | `development` prints colored lines; other values print JSON | `apps/api/src/config/logger.config.ts` |
| Redacted fields | `REDACTED_PATHS` | `apps/api/src/config/logger.config.ts` |

## Failure cases

- An incoming `x-request-id` longer than 128 characters, or with characters
  other than letters, digits, `.`, `_`, `:` and `-`, is replaced with a new
  UUID, so callers cannot inject text into the logs.
- Request and response headers and bodies are never logged. If code passes a
  field such as `authorization`, `cookie`, `password`, `token`, `apiKey`,
  `secret` or `connectionString` to a log call, at the top level or one level
  deep, its value is replaced with `[Redacted]`.

## Verify by hand

```sh
pnpm --filter @spec-pilot/api dev
curl -si -H 'x-request-id: demo-1' 'http://127.0.0.1:3001/api/missing?token=abc'
curl -s http://127.0.0.1:3001/api/health
```

The first response has `x-request-id: demo-1`, and the API logs one `warn`
line for `GET /api/missing` with status 404, without `token=abc`. The health
request logs nothing.

## Known gaps

- Redaction covers fields at the top level and one level deep. Deeper
  secrets are not redacted, so do not log whole configuration or request
  objects.
