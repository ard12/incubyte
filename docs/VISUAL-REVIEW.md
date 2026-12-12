# Box Office visual review

Three planning agents reviewed real screenshots of the original application at 1440 × 980 and 390 × 844. They covered customer tasks, art direction, and organizer workflow/accessibility. The redesign uses the same API and PostgreSQL records. All screenshots below use disposable test data.

| Journey | Before | After |
| --- | --- | --- |
| Desktop discovery | [Original calendar](visual/before/discovery-desktop.png) | [Poster programme](visual/after/discovery-desktop.png) |
| Phone discovery | [Original mobile calendar](visual/before/discovery-mobile.png) | [Mobile lineup](visual/after/discovery-mobile.png) |
| Expanded mobile filters | [Original filters](visual/before/filters-mobile.png) | [Compact filters](visual/after/filters-mobile.png) |
| Booking history | [Original booking details](visual/before/bookings-mobile.png) | [Mobile ticket receipt](visual/after/bookings-mobile.png) |
| Account creation | [Original registration](visual/before/register-desktop.png) | [Programme registration](visual/after/register-desktop.png) |
| Organizer catalogue | [Original catalogue](visual/before/organizer-desktop.png) | [Inventory roster](visual/after/organizer-desktop.png) |
| Mobile event editor | [Original edit form](visual/before/editor-mobile.png) | [Revised edit form](visual/after/editor-mobile.png) |

## Changes driven by the audits

**Discovery and purchase.** The previous desktop row placed the purchase controls across a large gap from the event. On mobile the date stamp disappeared, and opening the filters pushed the first event below the initial viewport. The revised lineup places each date, venue, start time, ticket price and stock count alongside its print. The name field is always visible. Advanced filters share full-width rows and collapse on submission. An empty search has a direct recovery action.

**Tickets and focus.** Previously, two tickets priced at 18.75 first showed their 37.50 total after booking. The card now calculates the total as quantity changes. Confirmation appears beside the event and focuses a link-style button to the receipt. The receipt explains exactly how many seats cancellation returns. Registration carries the email into login, and cancelling returns keyboard focus to the affected receipt heading.

**Art direction.** Three original screen-print illustrations distinguish music, exhibitions and dance. They describe categories, not particular artists or venues. Unmatched categories use a geometric print. Artwork is decorative; event titles, dates, prices and status remain live text. Local WebP variants serve 360px thumbnails or 960px prints. Barlow Condensed and DM Serif Text are bundled locally with their SIL Open Font Licenses in `web/public/fonts/`.

**Organizer workflow.** The baseline used about 296 vertical pixels per desktop record. The new roster fits all four review events in the desktop viewport, with aligned schedule, price, stock and actions. The mobile roster keeps the stock change beside the current count. The editor opens with focus on its heading and returns focus to the affected record. Each seat form is named for its event.

## Second audit

All three auditors inspected the redesigned screens. The second review found clipped date inputs in the expanded filters, inconsistent alignment of the disabled Book control, and lost focus after applying advanced filters, recovering from an empty search or adding seats. The revised filter panel spans the available width. Closing it after applying retains focus on its toggle. Clearing an empty search focuses the name field. The inventory button stays focusable while its request is pending, and its form guards against repeat submissions.

The organizer auditor also checked the roster and editor at 320px. Both fit the viewport. Opening and closing an editor returned focus to the correct control.

## Historical redesign verification on 12 December 2026

The final reviewer walkthrough includes the subsequent receipt and last-seat fixes and the latest suite results. [Latest verification report](TEST-REPORT.md)

| Check | Result |
| --- | --- |
| `npm.cmd test` with `PLAYWRIGHT_CHANNEL=chrome` and `CAPTURE_REVIEW=1` | 34 passed, 0 failed, 0 skipped in 152.65 seconds. The run refreshed the four README journey screenshots. |
| Customer, 1440px and 390px | Registered and logged in using the keyboard, recovered from an empty search, checked a sold-out event, selected two tickets, verified the 37.50 total, booked and cancelled. PostgreSQL inventory returned to four. |
| Organizer, 1440px and 390px | Created, edited and deleted an event, added two seats and verified the stored count of six. Checked focus after editing, adding seats and deleting. |
| Express and PostgreSQL | Existing coverage passed for role and ownership checks, invalid and expired sessions, search bounds, price snapshots, simultaneous last-seat purchases, duplicate cancellation and the exact start boundary. |
| `node --test tests/visual-review.ts` with `AXE_SCRIPT` | Captured seven screens per width. All 14 fit horizontally and axe-core 4.14.1 reported zero violations for the WCAG 2/2.1 A and AA rules tested. |
| `npm.cmd run build` | TypeScript passed and Vite built 35 modules for production. |

The browser runs used desktop Chrome at desktop and phone viewport sizes. Physical devices and screen-reader use remain unverified. On this Windows host, Node workers occasionally retained pipe handles after fixture teardown. The test command exits workers after their assertions and teardown hooks finish. The hooks explicitly close Chrome, Vite, Express and PostgreSQL and remove the temporary database.

## Reproduce the captures

From the project root, with Google Chrome installed:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'chrome'
$env:VISUAL_REVIEW_DIR = 'docs/visual/after'
node --test --test-force-exit tests/visual-review.ts
```

The capture script starts an isolated PostgreSQL database, creates four example events and exercises real customer and organizer screens. Set `AXE_SCRIPT` to the local path of an axe-core browser bundle to run WCAG 2/2.1 A/AA tagged checks at each capture. The standard suite uses `tests/programme.test.ts` for the two-width keyboard and organizer regressions.
