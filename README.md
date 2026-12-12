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

## My AI Usage

OpenAI Codex read the visible assessment, scaffolded the project and configured its tooling. The commit history records each AI-assisted change and credits the tool. Keeping test and implementation commits separate makes it possible to check the observed failure independently.
