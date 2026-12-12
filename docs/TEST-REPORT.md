# Assessment verification

## Latest reviewer walkthrough · 12 December 2026

**36 passed, 0 failed, 0 skipped, 0 cancelled in 299.13 seconds.** This repeat walkthrough started from a new local clone outside the development repository, installed dependencies from the lockfile and used a fresh Compose volume. The full suite ran with `PLAYWRIGHT_CHANNEL=chrome` and `npm.cmd test`. Both `npm.cmd run typecheck` and `npm.cmd run build` exited successfully. Vite transformed 35 modules.

| Reviewer check | Observed result |
| --- | --- |
| Fresh install and database | A clean Git clone ran `npm.cmd ci` from the lockfile and installed 214 packages. After copying `.env.example` to `.env`, `docker compose up -d --wait db` created a new volume. `npm.cmd run db:migrate` applied four migrations. Before registration, PostgreSQL contained zero accounts and zero events. |
| README journey | The documented dev commands served Express on port 3000 and Vite on 5173. In Chrome 158 (Blink) and Firefox 162 (Gecko), separate organizer and customer sessions registered and logged in. In each browser the documented `admin:grant` command promoted the organizer, who created a four-seat concert. The customer searched, bought two tickets at 18.75, opened the focused receipt and cancelled. SQL confirmed two tickets, total 37.50, cancelled status and four seats available again. |
| Bundled assets | Both browsers loaded Barlow Condensed and DM Serif Text. The event card rendered its local music print. Both browsers also decoded the 960px and 360px WebP files for each of the three prints. |
| Exact receipt | Before the fix the confirmation opened history with focus on “My bookings”. The regression inserts a newer purchase of the same event before the original confirmation is followed. Focus now lands on the original one-ticket receipt. Cancelling it used the original purchase ID and left the two-ticket booking confirmed. Ordinary navigation opened the full history with focus on its page heading. |
| Stale last seat | Two Chrome customers saw one available seat before either acted. The winner booked it. Previously the other customer saw “Booking closed or insufficient seats available.” The second submission returned 409 and displayed “This event is sold out. No tickets were booked.” The refreshed card disabled Book. The customer found another bookable event and had an empty history. SQL found exactly one confirmed one-ticket booking for the contested event. |

The review services were stopped and the disposable Compose volume removed. The install completed with three moderate npm audit findings. Both behavior changes have separate failing-test and passing-implementation commits. [Browser regressions](../tests/reviewer-ui.test.ts)

## Historical runs

The first reviewer walkthrough reproduced the receipt-focus and last-seat messaging issues. After the two test-first fixes, that run passed all 36 tests in 127.85 seconds and completed the two-role walkthrough in Chrome and Firefox.

The visual redesign run passed 34 tests and captured the before-and-after screens. [Historical redesign review and screenshots](VISUAL-REVIEW.md)

The following results describe the original functional assessment at `3f33c3d`.

### Commands and environment

Windows, Node.js 24.14.1, npm 11.11.0, PostgreSQL 17.12, Playwright 1.66.0, Google Chrome 158.0.8127.108, and Vite 7.3.8. The HTTP tests use a new PostgreSQL cluster per file. The browser tests use the SPA and Express through the normal Vite proxy.

```powershell
$env:PLAYWRIGHT_CHANNEL='chrome'
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
```

The final source export of `3f33c3d` ran these commands against the clean lockfile installation.

| Check | Final result |
| --- | --- |
| Full suite | **30 passed, 0 failed, 0 skipped, 0 cancelled** in 80.41 seconds |
| Standalone TypeScript check | Passed, exit 0 |
| Production SPA build | Passed, exit 0. Vite transformed 34 modules and emitted HTML, CSS and JavaScript. |

### Requirement coverage

| Area | Observed behavior |
| --- | --- |
| Registration and login | Public requests asking for admin saved regular accounts. Password hashes verified. Valid credentials produced opaque tokens. Wrong credentials, unknown accounts, and missing, invalid or expired tokens were rejected. |
| Administrator access | A local CLI promoted a registered account. Unauthenticated and regular users were denied management mutations. Chrome created, edited, added seats and deleted an event. Duplicate codes on create/update returned 409 and preserved the existing rows. |
| Discovery | Seeded past events were excluded. All seven filter inputs were exercised individually and in combination. Matching future events appeared in date order. The empty dashboard and populated dashboard were exercised in Chrome. |
| Booking | The database saved user, event, quantity, purchase time, original price, total and status. After the event price changed, three previously booked tickets at 22.35 still totalled 67.05. |
| Rejections and concurrency | Zero, negative, fractional, string, null, excessive and out-of-range quantities left seats and history unchanged. Two simultaneous last-seat purchases produced one 201 and one 409, one booking row and zero remaining seats. |
| Ownership and cancellation | Foreign users, including another administrator, could not cancel. Simultaneous duplicate cancellations returned one 200 and one 409 and restored seats once. Started bookings retained their status and inventory. Booking history also prevented event deletion after cancellation. |
| Start boundary | The PostgreSQL eligibility predicate accepted one microsecond before start and rejected equality and one microsecond after. A separate browser-clock test checked the book and cancel controls one millisecond before start and at equality. |
| End-to-end inventory | An admin created a four-seat concert. A customer searched it with all filters, selected two tickets at 18.75 and saw 37.50 in My bookings. Cancellation restored four seats, verified in PostgreSQL and the administrator screen. Sold-out and newly started cards disabled booking. |

### Fresh setup and UI checks

At revision `93c989d` a fresh Git source export with no dependencies or database ran `npm.cmd ci --cache <local-npm-cache> --no-audit --no-fund`. npm installed 214 packages and printed a deprecation notice for the migration tool's transitive `glob@11.1.0`. The application built successfully.

A fresh Compose project and volume were created with `docker compose -p incubyte-review-01a269d2 up -d --wait db`. With a copy of `.env.example` as `.env`, `npm.cmd run db:migrate` applied all four migrations. A second run reported no pending migrations. The normal `dev:api` and `dev:web` scripts served the API on port 3000 and the SPA on port 5173.

Chrome registered two users in separate browser contexts. The documented `admin:grant` command promoted the first user. The administrator created a concert, the customer booked and cancelled, and an independent SQL read returned four available seats, two tickets, total 37.50 and status `cancelled`. The temporary Compose project and its volume were removed after verification.

Axe-core 4.14.1 reported zero violations for its WCAG 2/2.1 A/AA tagged rules on registration, the admin editor, mobile search and mobile bookings. The mobile booking viewport was 390 × 844 and the browser test checked for horizontal overflow. Coverage is limited to Chrome and automated accessibility rules. Physical devices, other browsers, manual screen-reader testing and deployment were outside this run.

The four linked screenshots were captured from the running two-role browser test. To regenerate them, set `CAPTURE_REVIEW=1` and `PLAYWRIGHT_CHANNEL=chrome`, then run `node --test tests/customer-ui.test.ts` from the repository root.

### Red and Green evidence

| Slice | Red | Green |
| --- | --- | --- |
| Public registration | e8fa9b7 | a7f7591 |
| Login | 9765991 | b547a10 |
| Protected calendar | 9faa794 | 5bd1a99 |
| Login through dashboard | 42eda98 | 8de3275 |
| Administrator provisioning and event CRUD | 53458dc | a4aee8f |
| Search | 015adb5 | dfdf4e0 |
| Atomic booking and personal history | 57d275f | a7fa063 |
| Cancellation and restoration | a4226bd | a937053 |
| Management UI | 4a6b1c9 | 8149ea0 |
| Two-role customer journey | 27ef3bd | f8aba40 |
| Exact browser start boundary found in review | cd71d46 | 3f33c3d |

The first full review run passed all 29 behavior tests and hit two Windows file locks while removing temporary database directories. The fixture now waits and retries cleanup after PostgreSQL exits. The repeated 29-test suite passed at `93c989d`. The final browser boundary regression reproduced an enabled Book button between polling ticks. The UI now schedules its update at the next start time.

## Submission handoff

The candidate supplies their own reflection in the README and the final development-chat export in `prompts/` once the session ends. Incubyte identified the development chat as the session for submission. Publication, deployment and external submission remain separate decisions.
