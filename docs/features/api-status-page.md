# API status page

The web app's home page shows whether the NestJS API is reachable.

## Behavior

1. When the home route (`/`) loads, its loader calls the `checkApi` server
   function.
2. On the server, `checkApi` requests `/api/health` on the origin in
   `API_URL`.
3. The result is `true` only when the response is 2xx and the JSON body is an
   object with `status` equal to `"ok"`.
4. The page shows "NestJS API", the endpoint `GET /api/health`, and either
   **Online** or **Unavailable**.

The check runs on the server, so the browser never calls the API directly and
the API needs no CORS setup.

## Interfaces

| Interface | Detail | File |
| --- | --- | --- |
| `/` | Home route with the status list | `apps/web/src/routes/index.tsx` |
| `checkApi` | `GET` server function that calls the API | `apps/web/src/routes/index.tsx` |
| `API_URL` | API origin, default `http://127.0.0.1:3001` | `apps/web/src/routes/index.tsx` |

## Failure cases

The page shows **Unavailable** when:

- the API does not answer within 2 seconds,
- the connection fails,
- the response status is not 2xx,
- the body is not JSON, or its `status` is not `"ok"`.

The page itself still renders in every case.

## Verify by hand

1. Run `pnpm dev` and open http://127.0.0.1:3000. The status shows
   **Online**.
2. Stop the API, or run the web app alone with
   `pnpm --filter @spec-pilot/web dev`, and reload. The status shows
   **Unavailable**.

## Known gaps

- The status is checked once per page load. It does not refresh on its own.
- No automated test covers it.
