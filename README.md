# URL Shortener Pro

A robust, fast and scalable URL shortener API built with Node.js, Express, TypeScript, MongoDB and Redis.

## 🚀 Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js (v5)
- **Language**: TypeScript (running via `tsx`)
- **Database**: MongoDB (with Mongoose)
- **Caching**: Redis
- **ID Generation**: nanoid
- **Infrastructure**: Docker & Docker Compose
- **Testing**: Node.js Native Test Runner (`tsx --test`) & Supertest

## 📦 Prerequisites

Make sure you have the following installed on your machine:

- [Node.js](https://nodejs.org/) (v22+ recommended for native test runner features)
- [Docker](https://www.docker.com/) and [Docker Compose](https://docs.docker.com/compose/)

## 🛠️ Installation & Setup

1. **Clone the repository**:

   ```bash
   git clone https://github.com/<your-username>/url-shortener-pro.git
   cd url-shortener-pro
   ```

2. **Install dependencies**:

   ```bash
   npm install
   ```

3. **Environment Variables**:
   Copy the example file and adjust it if needed:

   ```bash
   cp .env.example .env
   ```

   | Variable           | Default                                   | Description                 |
   | ------------------ | ----------------------------------------- | --------------------------- |
   | `PORT`             | `3000`                                    | HTTP port                   |
   | `MONGO_URI`        | `mongodb://localhost:27017/url-short-pro` | MongoDB connection string   |
   | `REDIS_URL`        | `redis://localhost:6379`                  | Redis connection string     |
   | `REDIS_EXPIRATION` | `86400`                                   | Cache TTL in seconds (24 h) |

4. **Start Infrastructure (MongoDB & Redis)**:
   You can easily spin up the required databases using Docker Compose:

   ```bash
   npm run docker:run
   ```

5. **Run the Application**:
   - For development (with watch mode):
     ```bash
     npm run dev
     ```
   - For production/standard start:
     ```bash
     npm start
     ```

## 🔌 API

| Method | Path              | Description                                                            |
| ------ | ----------------- | ---------------------------------------------------------------------- |
| `GET`  | `/health`         | Liveness check: `{ status, uptime, timestamp }`                        |
| `POST` | `/url/create`     | Body `{ "url": "https://..." }`. Returns `201` with the saved document |
| `GET`  | `/url/:shortCode` | `302` redirect to the original URL, or `404`                           |

```bash
curl -X POST http://localhost:3000/url/create \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://example.com"}'
```

**Behaviour worth knowing**

- Only public `http(s)` URLs are accepted: no credentials, and no `localhost`, private, loopback or link-local addresses. Maximum length is 2048 characters.
- Rate limits per client: `POST /url/create` 10 requests/minute, `GET /url/:shortCode` 120 requests/minute (`429` when exceeded). Limits are in memory, so they are per process.
- Redirects are cached in Redis (`REDIS_EXPIRATION`), and every redirect increments the `clicks` counter atomically.
- Errors are returned as `{ "error": "..." }`. Security headers are set with `helmet`.

## 📜 Available Scripts

- `npm run dev`: Starts the server in development mode using `tsx watch` with environment variables from `.env`.
- `npm start`: Starts the application using `tsx` with environment variables from `.env`.
- `npm run docker:run`: Starts MongoDB and Redis containers in the background (`docker compose up -d`).
- `npm test`: Runs integration and unit tests using the native Node.js test runner (requires MongoDB and Redis running).
- `npm run test:watch`: Runs tests in watch mode.
- `npm run typecheck`: Type-checks the project with `tsc --noEmit`.
- `npm run lint`: Lints the code with ESLint.
- `npm run format` / `npm run format:check`: Formats the code with Prettier, or checks formatting.

## 📂 Project Structure

```text
src/
├── app.ts                 # Express App setup and configuration
├── server.ts              # Server entry point
├── config/                # Configuration files (Database, Redis, etc.)
├── controllers/           # Route handlers / Logic
├── middlewares/           # URL validation, rate limiting, error handling
├── models/                # Mongoose Database Models
├── routes/                # API Route definitions
├── services/              # Business logic layer
└── shared/
    └── interfaces/        # TypeScript interfaces and types

tests/
├── integration/           # API integration tests
└── unit/                  # Unit tests for services and utils
```

## 🤖 Working with Claude Code

The repository includes a `CLAUDE.md` (architecture, commands and conventions) and a `.claude/settings.json` (a small permission allowlist) so [Claude Code](https://claude.com/claude-code) can work on the project with the right context.

## 📝 License

This project is licensed under the MIT License.
