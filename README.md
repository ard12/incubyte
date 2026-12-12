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

## Test suite

Run `npx playwright install chromium` once, then `npm test`. If Google Chrome is already installed, PowerShell users can set `$env:PLAYWRIGHT_CHANNEL='chrome'` for the current session and skip the browser download. On Linux, `npx playwright install --with-deps chromium` installs the required browser libraries as well.

The tests start temporary native PostgreSQL 17 servers, run the application's migrations, and exercise Express over HTTP. Browser tests submit the React forms through Vite's API proxy. Each test file gets a separate on-disk database, removed at shutdown. Run the tests under a regular OS user.

| Registration check | Red (`e8fa9b7`) | Green |
| --- | --- | --- |
| Public API request includes `role: "admin"` | Expected 201, received 404 | 201, saved role is `user`, hash verifies |
| Visitor submits the SPA form | Email field was missing | Account confirmation shown, saved role is `user`, hash verifies |

The login and dashboard checkpoint adds ten tests. They cover valid and invalid credentials, missing/invalid/expired bearer tokens, empty and seeded event lists, and two Chrome journeys. Browser coverage includes registration through login to the populated dashboard, plus retrying an incorrect password and seeing the empty dashboard. Seed dates are relative to PostgreSQL's clock.

## Public registration

The form sends `POST /api/auth/register` with a JSON object containing `email` and `password` (at least eight characters). The API trims and lowercases the email, stores an Argon2id password hash and lets PostgreSQL assign the `user` role. The insert accepts only the email and password hash. A successful response is HTTP 201 with `id`, `email` and `role`. Invalid input receives HTTP 400 and a duplicate email receives HTTP 409.

## Login and upcoming events

For an existing checkout, run `npm run db:migrate` before starting the API. In the SPA, select **Log in**, enter your registered email and password, and submit. A fresh development database shows **No upcoming events.** The suite seeds a past event and two future events to exercise the populated dashboard.

`POST /api/auth/login` takes the same JSON fields as registration. Success returns HTTP 200 with `{ "token": "…" }`. Invalid credentials return HTTP 401. The token is opaque and expires after one hour. PostgreSQL stores its SHA-256 digest. The SPA keeps the token in the tab's session storage.

`GET /api/events` requires an `Authorization: Bearer <token>` header. It returns HTTP 401 when the token is missing, unknown or expired. With a current session it returns a JSON array ordered by start time, with the event code breaking ties. Events leave the list at their start time. Sold-out upcoming events remain visible. Start times are ISO timestamps and ticket prices are decimal strings.

## My AI Usage

OpenAI Codex read the visible assessment, scaffolded the project and wrote the HTTP and browser tests. It ran them before implementing the migration, registration endpoint and form. The direct database assertions check the role and password hash independently of the HTTP response. Keeping the failing tests in their own commit makes the progression reproducible and helps distinguish a missing feature from a test environment problem.

For the dashboard checkpoint, Codex added and ran the failing tests for login, protected event listing, and the browser journey in three separate increments. The browser run caught a form-switch timing issue that the HTTP tests could not observe.
