# Event Ticket Booking

A ticket booking assessment built in small, test-first increments with React, TypeScript, Vite, Tailwind, Express and PostgreSQL.

## Local development

From the repository root, use Node.js 24 and npm. Start PostgreSQL 17 with Docker Compose, or set `DATABASE_URL` in `.env` to an existing development database.

```powershell
npm ci
Copy-Item .env.example .env
docker compose up -d --wait db
npm run db:migrate
npm run dev:api
```

In a second terminal, run `npm run dev:web` and open the URL Vite prints (usually http://127.0.0.1:5173). Vite forwards requests under `/api` to Express on port 3000. Run `npm run build` to check the TypeScript and build the SPA. Use `docker compose stop db` to stop the development database and keep its data.

## Registration tests

Run `npx playwright install chromium` once, then `npm test`. If Google Chrome is already installed, PowerShell users can set `$env:PLAYWRIGHT_CHANNEL='chrome'` for the current session and skip the browser download. On Linux, `npx playwright install --with-deps chromium` installs the required browser libraries as well.

The tests start a temporary native PostgreSQL 17 server, run the application's migrations, and exercise Express over HTTP. A browser test submits the React form through Vite's API proxy. Each run creates a separate on-disk database and removes it at shutdown. Run the tests under a regular OS user.

| Registration check | Red (`e8fa9b7`) | Green |
| --- | --- | --- |
| Public API request includes `role: "admin"` | Expected 201, received 404 | 201, saved role is `user`, hash verifies |
| Visitor submits the SPA form | Email field was missing | Account confirmation shown, saved role is `user`, hash verifies |

## Public registration

The form sends `POST /api/auth/register` with a JSON object containing `email` and `password` (at least eight characters). The API trims and lowercases the email, stores an Argon2id password hash and lets PostgreSQL assign the `user` role. The insert accepts only the email and password hash. A successful response is HTTP 201 with `id`, `email` and `role`. Invalid input receives HTTP 400 and a duplicate email receives HTTP 409.

## My AI Usage

OpenAI Codex read the visible assessment, scaffolded the project and wrote the HTTP and browser tests. It ran them before implementing the migration, registration endpoint and form. The direct database assertions check the role and password hash independently of the HTTP response. Keeping the failing tests in their own commit makes the progression reproducible and helps distinguish a missing feature from a test environment problem.
