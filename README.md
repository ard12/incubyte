# Box Office · Event Ticket Booking

A React and Tailwind SPA for browsing performances, reserving tickets and cancelling bookings. Administrators manage the event catalogue and inventory. The Express API uses PostgreSQL for accounts, sessions, events and booking history.

![The upcoming programme with original category prints and per-event ticket totals](docs/visual/after/discovery-desktop.png)

## Run locally

Use Node.js 24, npm and Docker Compose. From the repository root in PowerShell:

```powershell
npm.cmd ci
Copy-Item .env.example .env
docker compose up -d --wait db
npm.cmd run db:migrate
npm.cmd run dev:api
```

In a second terminal run `npm.cmd run dev:web`. Open the address printed by Vite, normally http://127.0.0.1:5173. The development proxy forwards `/api` to Express on port 3000. On macOS or Linux use `npm` and `cp .env.example .env`. Keep an existing configured `.env` when upgrading. With an existing PostgreSQL 17 database, set `DATABASE_URL` and run the migrations directly. `docker compose stop db` preserves the local data.

## Try both roles

1. Register an account in the browser, for example `organizer@example.test`, using your own password.
2. In a terminal at the repository root, run `npm.cmd run admin:grant -- organizer@example.test`. This local operator command promotes an existing account using the configured database. Log in and choose **Manage events → New event**.
3. Create a future concert with four seats and a ticket price of 18.75. The management screen also lets you edit details, add seats and delete an unused event.
4. In a private browser window, register and log in with a different email. Open **Search and filter**, find the concert, select two tickets and choose **Book**. Choose **View receipt** to focus that purchase and verify the total of 37.50. **My bookings** opens the full history.
5. Choose **Cancel booking**. Return to **Events** to see four available seats again. Each window keeps its own session.

A new database starts empty. Demo and test customers supply their own credentials. The application creates regular users on public registration.

| Administrator editor | Customer booking on mobile |
| --- | --- |
| ![Event editor](docs/screenshots/event-editor.png) | ![Confirmed mobile booking](docs/screenshots/my-bookings-mobile.png) |

[Mobile programme](docs/visual/after/discovery-mobile.png) · [Administrator catalogue](docs/screenshots/manage-events.png) · [Visual review and before/after comparisons](docs/VISUAL-REVIEW.md) · [Assessment verification report](docs/TEST-REPORT.md)

## API

Send JSON request bodies. Protected routes use `Authorization: Bearer <token>`. Login returns a random opaque token valid for one hour. PostgreSQL stores its SHA-256 digest and the browser uses session storage. Session checks read the user's current role from the database.

| Method and route | Access | Behavior |
| --- | --- | --- |
| POST /api/auth/register | Public | Email and password of at least eight characters. Normalizes email and stores an Argon2id hash. Returns 201. |
| POST /api/auth/login | Public | Verifies credentials and returns a token. Invalid credentials receive 401. |
| GET /api/auth/me | Signed in | Returns the current role. |
| GET /api/events | Signed in | Upcoming events sorted by start time and code, including sold-out events. |
| GET /api/events/search | Signed in | Combines name, venue, category, from, to, minPrice and maxPrice. |
| GET /api/events/manage | Admin | Lists all events, including past events, for editing. |
| POST /api/events | Admin | Creates an event with code, name, venue, category, startsAt, ticketPrice and seatsAvailable. |
| PUT /api/events/:id | Admin | Replaces descriptive fields, start time and price. Existing inventory is preserved. |
| DELETE /api/events/:id | Admin | Deletes an event with no booking history. Returns 204. |
| POST /api/events/:id/add-seats | Admin | Adds a positive whole number of seats, e.g. `{"seats":5}`. |
| POST /api/events/:id/book | Signed in | Books a positive whole number of tickets, e.g. `{"tickets":2}`. Returns 201. |
| GET /api/bookings/me | Signed in | Lists the caller's bookings with quantities, prices, totals, booking times and status. |
| POST /api/bookings/:id/cancel | Owner | Cancels a confirmed future booking and returns its tickets. |

### Data and boundary decisions

- Event codes are unique and case-sensitive after trimming. Create and update return 409 on a duplicate.
- Search text is a case-insensitive literal substring. Date and price bounds are inclusive and may be combined. The SPA interprets date inputs in the browser's local time zone. The API accepts ISO timestamps with offsets. Events cease to be upcoming at their start instant.
- Ticket prices are nonnegative decimal amounts with two fractional digits. The assessment specifies no currency. PostgreSQL snapshots the price at booking time and computes the total in decimal arithmetic.
- Booking, seat additions and cancellation lock the relevant event row. Booking and cancellation check the database clock after acquiring the lock. The inventory change and booking change commit together. Additions preserve room to restore outstanding tickets up to the supported integer capacity.
- Only the booking owner can cancel, strictly before the start. Foreign booking IDs return 404. A repeated cancellation, insufficient inventory or a closed booking window returns 409. Cancelled bookings stay in history. An event with confirmed or cancelled bookings cannot be deleted.
- Editing an event updates the current name, venue and start time shown to ticket holders. The original purchase price and total stay fixed. The add-seats operation controls inventory independently of editing.

## Tests and build

```powershell
# For an installed Google Chrome
$env:PLAYWRIGHT_CHANNEL='chrome'
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
```

Alternatively install bundled Chromium with `npx playwright install chromium` and leave `PLAYWRIGHT_CHANNEL` unset. On Linux use `npx playwright install --with-deps chromium` if browser libraries are needed. Run tests under a regular OS user. Each integration test file creates an isolated native PostgreSQL 17 cluster, applies the migrations, and cleans up. The browser journeys run through the Vite proxy and real Express API.

## My AI Usage

OpenAI Codex read the visible assessment, scaffolded the projects, wrote the tests and implemented the application. It ran each new group of failing tests before implementing the feature, kept Red and Green commits separate, and added its co-author trailer to the assisted commits. The browser tests caught a form-switch timing issue and a booking button that remained enabled between clock ticks at the start of an event. PostgreSQL tests drove the event-row locking and the capacity check needed to return previously booked seats. Codex also exercised the setup instructions from a clean source export. Screenshots come from the running application during the two-role browser test.

For the visual redesign, three Codex planning agents audited the running screens and reviewed the result. ImageGen produced the three category prints. Codex optimized the assets, implemented the programme and ticket receipts, and exercised the keyboard and organizer journeys in Chrome.

I started with registration because I wanted to see one failing test, the code that fixed it, and a form I could try. After that I asked Codex to work through longer stretches so I could review a whole booking flow at once. The receipt was a good example of why that mattered. A purchase could succeed and “View receipt” could still take you to the whole booking list. Next time I’d ask for the two-bookings case earlier.

[Original Codex development chat](https://chatgpt.com/s/cx_6b1eb988b90c81918f9e007b8493c5b5) · [Development conversation](prompts/development-conversation.md) · [Development prompts](prompts/development-prompts.md)
