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
- There is no build script.
- Claude Code permissions live in `.claude/settings.json`.

## Architecture

Request flow: route, then middleware, then controller, then service, then Mongoose model and Redis. Controllers and `UrlService` use static methods.

- `src/server.ts`: entry point. Connects Mongo, then Redis, then listens (`PORT`, default 3000). A failed connection calls `process.exit(1)`.
- `src/app.ts`: Express app. Applies `helmet()` and `express.json()`, mounts `/health` and `/url`, then `errorHandler`.
- `src/config/`: `database.ts` (Mongo) and `redis.ts` (Redis).
- `src/routes/`, `src/controllers/`: `url.*` and `health.*`.
- `src/services/url.service.ts`: business logic.
- `src/models/url.model.ts`: `urls` collection with `originalUrl`, `shortCode` (unique), `clicks`, plus timestamps.
- `src/middlewares/`: `validateUrl` (create only), `rateLimiter` (`createRateLimiter` factory; `POST /url/create` is limited to 10/min and `GET /url/:shortCode` to 120/min per client, `/health` is not limited; over the limit returns 429 `{error}`) and `errorHandler`. `validateUrl` parses with `new URL()` and accepts only public `http(s)` URLs: no credentials, no localhost, private, link-local or loopback hosts (IPv4 and IPv6), max 2048 characters. It only checks the literal host, so a public domain that resolves to a private IP is not blocked.
- `src/shared/interfaces/url.interface.ts`: `IUrl`.

Endpoints:

- `GET /health`
- `POST /url/create` with body `{url}`. Returns 201 with the saved document, or 400 on an invalid URL.
- `GET /url/:shortCode`. Returns a 302 redirect or a 404.

Caching: Redis key is `shortCode`, value is `originalUrl`, TTL is `REDIS_EXPIRATION` seconds (default 86400). Create does not populate the cache; it is filled on the first redirect (cache miss). Cache hit increments clicks with a fire-and-forget `$inc` (errors are logged). Cache miss does an atomic `findOneAndUpdate` with `$inc`, then sets the key.

## Environment variables

Loaded from `.env` via `--env-file=.env`. Copy `.env.example` to `.env`; `.env` is gitignored.

- `PORT` (default 3000)
- `MONGO_URI` (default `mongodb://localhost:27017/url-short-pro`)
- `REDIS_URL` (default `redis://localhost:6379`)
- `REDIS_EXPIRATION` (default 86400)

## Tests

- `tests/unit/`: mock the service and controller.
- `tests/integration/`: use real Mongo and Redis and write real documents.
- `tests/unit/url.service.unit.test.ts`: `UrlService` with Redis and the model mocked (`mock.method`), no database needed.
- `tests/unit/validateUrl.unit.test.ts`: table-driven accept/reject cases for the URL validator.
- `tests/unit/rateLimiter.unit.test.ts` and `tests/unit/security.headers.test.ts`: rate limiter behaviour, helmet headers, and limiter wiring on the real app (no database needed).
- `tests/unit/errorHandler.unit.test.ts`: error mapping, through the real app and an isolated app.

## Conventions and gotchas

- Import style is inconsistent (`url.service.ts` uses `.js` suffixes, the rest are extensionless), but `npm run typecheck` passes, so it is cosmetic.
- Error responses are all `{error}`. `errorHandler` is reachable (e.g. `express.json()` parse errors): malformed JSON is 400, an oversized body is 413, anything else is a generic 500 that never leaks the internal message. Controllers catch their own errors and return a generic 500.
- Controllers trust `validateUrl` for the `url` body field and Express for `:shortCode`, so they do not re-check them. Express 5 leaves `req.body` undefined when no JSON was sent; use `req.body?.x`.
- Git repo on branch `main`. Code is formatted with Prettier, so keep `npm run format:check` clean.

## Known issues (not yet fixed)

- There is no auth.
- Rate limits use the in-memory store, so they are per process and reset on restart. With several instances or a reverse proxy, switch to a shared store (Redis) and set Express `trust proxy`, otherwise every client appears to come from the proxy IP.
- Mongo and Redis run without authentication. They are pinned (`mongo:9.0`, `redis:8.12-alpine`) and bound to `127.0.0.1` only, so they are not reachable from the network.
