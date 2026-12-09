# CLAUDE.md

REST API that shortens URLs and redirects short codes to the original URL. MongoDB is the source of truth, Redis caches lookups, and each redirect increments a `clicks` counter. No frontend. Stack: TypeScript on Node 22+, Express 5, Mongoose 9, `redis` v5, `nanoid`.

## Commands

- `npm install`
- `npm run docker:run`: start MongoDB and Redis (`docker compose up -d`, Compose v2). Required before the app or the integration tests.
- `npm run dev`: watch mode via `tsx` (loads `.env`).
- `npm start`: run once via `tsx` (loads `.env`).
- `npm test` / `npm run test:watch`: `tsx --test tests/**/*.test.ts` (Node native runner + `supertest`).
- `npm run typecheck`: `tsc --noEmit`. Code is run directly by `tsx`, so type errors are not caught at runtime; run this to catch them.
- `npm run lint` (ESLint, flat config in `eslint.config.mjs`), `npm run format` / `format:check` (Prettier, `.prettierrc`).
- Lint tooling devDependencies must be installed once: `npm i -D eslint @eslint/js typescript-eslint prettier eslint-config-prettier`.
- There is no build script.
- Claude Code permissions live in `.claude/settings.json`.

## Architecture

Request flow: route, then middleware, then controller, then service, then Mongoose model and Redis. Controllers and `UrlService` use static methods.

- `src/server.ts`: entry point. Connects Mongo, then Redis, then listens (`PORT`, default 3000). A failed connection calls `process.exit(1)`.
- `src/app.ts`: Express app. Mounts `/health` and `/url`, then `errorHandler`.
- `src/config/`: `database.ts` (Mongo) and `redis.ts` (Redis).
- `src/routes/`, `src/controllers/`: `url.*` and `health.*`.
- `src/services/url.service.ts`: business logic.
- `src/models/url.model.ts`: `urls` collection with `originalUrl`, `shortCode` (unique), `clicks`, plus timestamps.
- `src/middlewares/`: `validateUrl` (create only) and `errorHandler`.
- `src/shared/interfaces/url.interface.ts`: `IUrl`.

Endpoints:

- `GET /health`
- `POST /url/create` with body `{url}`. Returns 201 with the saved document, or 400 on an invalid URL.
- `GET /url/:shortCode`. Returns a 302 redirect or a 404.

Caching: Redis key is `shortCode`, value is `originalUrl`, TTL is `REDIS_EXPIRATION` seconds (default 86400). Create does not populate the cache; it is filled on the first redirect (cache miss). Cache hit increments clicks with an un-awaited `$inc`. Cache miss does `findOne`, sets the key, then `clicks++; save()`.

## Environment variables

Loaded from `.env` via `--env-file=.env`. Copy `.env.example` to `.env`; `.env` is gitignored.

- `PORT` (default 3000)
- `MONGO_URI` (default `mongodb://localhost:27017/url-short-pro`)
- `REDIS_URL` (default `redis://localhost:6379`)
- `REDIS_EXPIRATION` (default 86400)

The README says `MONGODB_URI`, which is wrong. The code reads `MONGO_URI`.

## Tests

- `tests/unit/`: mock the service and controller.
- `tests/integration/`: use real Mongo and Redis and write real documents.
- Coverage is thin: nothing tests `UrlService`, `validateUrl` or `errorHandler`, or the click and cache logic.

## Conventions and gotchas

- Import style is inconsistent (`url.service.ts` uses `.js` suffixes, the rest are extensionless), but `npm run typecheck` passes, so it is cosmetic.
- Error responses differ: controllers return `{error}`, `errorHandler` returns `{success, message}` (and is effectively unreachable, since controllers catch their own errors).
- Git was initialised on branch `main` with no commits yet.
- Package metadata is inconsistent: `package.json` says ISC, the README says MIT.

## Known issues (not yet fixed)

- Short-code collisions are not retried and surface as a 500.
- Click counting on a cache miss is non-atomic. The cache-hit `$inc` has no `.catch`.
- `validateUrl` only checks the `http(s)://` prefix. There is no rate limiting, auth or helmet.
- Docker Compose publishes Mongo (27017) and Redis (6379) on all interfaces without authentication, using `mongo:latest`.
