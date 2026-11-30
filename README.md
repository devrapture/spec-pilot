# Spec Pilot

TypeScript monorepo with pnpm workspaces and Turborepo.

| Workspace | Stack | Local URL |
| --- | --- | --- |
| `apps/web` | TanStack Start, React, Vite | http://127.0.0.1:3000 |
| `apps/api` | NestJS | http://127.0.0.1:3001/api/health |

The web app checks the NestJS health endpoint from a TanStack Start server function. The home page displays the result.

## Development

Use Node.js 24.15+ on the 24.x line or Node.js 26+, with pnpm 12.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Turborepo starts both apps in watch mode. To start one workspace, run `pnpm --filter @spec-pilot/api dev` or `pnpm --filter @spec-pilot/web dev`.

## Build and run

```sh
pnpm typecheck
pnpm build
pnpm start
```

The production command runs the compiled NestJS API and the TanStack Start Node server built by Nitro. TanStack Start regenerates `apps/web/src/routeTree.gen.ts` when you run the web app or build it.

## Configuration

Set environment variables in your shell before running a command.

| Variable | Purpose | Default |
| --- | --- | --- |
| `API_HOST` | Address the NestJS API binds to | `127.0.0.1` |
| `API_PORT` | Port the NestJS API binds to | `3001` |
| `API_URL` | API origin used by the web server | `http://127.0.0.1:3001` |
| `HOST` | Production web server bind address | `0.0.0.0` |
| `PORT` | Production web server port | `3000` |

For example, to move the API to port 4001, run `API_PORT=4001 API_URL=http://127.0.0.1:4001 pnpm dev`.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Run `pnpm lint`, `pnpm typecheck` and `pnpm build` before you push; `pnpm lint:fix` fixes formatting. Feature behavior is documented in [docs/features/](docs/features/README.md).
