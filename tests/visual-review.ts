import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { openBookingSite } from './support.ts';
import { account, seeded, password } from './fixtures.ts';
import { loginPage } from './browser-support.ts';
import type { Page } from 'playwright';

const directory = process.env.VISUAL_REVIEW_DIR;
if (!directory) throw new Error('Set VISUAL_REVIEW_DIR to the screenshot destination.');
test('capture programme, tickets, authentication and organizer views at two widths', async (t) => {
  await mkdir(directory, { recursive: true });
  const issues: string[] = [];
  const events = [
    ['Night Music at the Observatory', 'Chamber music', 'Meridian Hall', '18.75', 24],
    ['Ceramic Futures', 'Exhibition', 'Warehouse Eight', '12.00', 0],
    ['Bodies in Motion', 'Dance', 'The Studio Theatre', '24.00', 7],
    ['After Hours Assembly', 'Community', 'The Reading Room', '0.00', 12],
  ] as const;
  for (const [index, [name, category, venue, ticketPrice, seatsAvailable]] of events.entries()) {
    const date = new Date(new Date().getFullYear() + 1, 2, 12 + index * 2, 19, 30);
    await seeded({
      name,
      category,
      venue,
      ticketPrice,
      seatsAvailable,
      code: ['OBS-NIGHT', 'CLAY-OPEN', 'DANCE-03', 'ROOM-04'][index],
      startsAt: date.toISOString(),
    });
  }
  const organizer = await account('admin');
  for (const [size, width, height] of [
    ['desktop', 1440, 980],
    ['mobile', 390, 844],
  ] as const) {
    const page = await openBookingSite(t);
    await page.setViewportSize({ width, height });
    async function snap(p: Page, name: string) {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, (i) => i.decode().catch(() => {})));
      });
      await p.screenshot({
        path: directory + '/' + name + '-' + size + '.png',
        animations: 'disabled',
        fullPage: true,
      });
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        name + ' overflows at ' + width,
      );
      if (process.env.AXE_SCRIPT) {
        await p.addScriptTag({ path: process.env.AXE_SCRIPT });
        const violations = await p.evaluate(async () => {
          type Finding = { id: string; nodes: { target: unknown[] }[] };
          const axe = (
            window as unknown as {
              axe: { run: (root: Document, config: unknown) => Promise<{ violations: Finding[] }> };
            }
          ).axe;
          const result = await axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
          });
          return result.violations.map(
            (v) => v.id + ' ' + JSON.stringify(v.nodes.map((n) => n.target)),
          );
        });
        issues.push(...violations.map((v) => name + ' ' + size + ' ' + v));
      }
    }
    await snap(page, 'register');
    const person = await account();
    await page.getByRole('link', { name: 'Log in' }).click();
    await page.getByRole('heading', { name: 'Log in' }).waitFor();
    await snap(page, 'login');
    await page.getByLabel('Email').fill(person.email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Log in' }).click();
    const card = page.getByRole('listitem').filter({ hasText: 'Night Music at the Observatory' });
    await card.waitFor();
    await snap(page, 'discovery');
    await page.getByText('Search and filter', { exact: true }).click();
    await snap(page, 'filters');
    await card.getByLabel('Tickets').fill('2');
    await card.getByRole('button', { name: 'Book', exact: true }).click();
    await page.getByText('Booking confirmed.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'My bookings', exact: true }).first().click();
    await page.getByRole('button', { name: 'Cancel booking' }).waitFor();
    await snap(page, 'bookings');
    await page.getByRole('button', { name: 'Cancel booking' }).click();
    await page.getByText('Cancelled', { exact: true }).waitFor();
    const admin = await openBookingSite(t);
    await admin.setViewportSize({ width, height });
    await loginPage(admin, organizer.email);
    await admin.getByRole('button', { name: 'Manage events' }).click();
    await admin.getByRole('button', { name: 'Edit', exact: true }).first().waitFor();
    await snap(admin, 'organizer');
    await admin.getByRole('button', { name: 'Edit', exact: true }).first().click();
    await admin.getByLabel('Event name', { exact: true }).waitFor();
    await snap(admin, 'editor');
  }
  assert.deepEqual(issues, []);
});
