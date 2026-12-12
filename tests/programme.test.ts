import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import type { Locator, Page } from 'playwright';
import { account, password, seeded, seats } from './fixtures.ts';
import { openBookingSite } from './support.ts';
import { fillEvent, loginPage } from './browser-support.ts';

async function tabTo(page: Page, target: Locator) {
  await target.waitFor();
  for (let i = 0; i < 90; i++) {
    if (await target.evaluate((node) => document.activeElement === node)) return;
    await page.keyboard.press('Tab');
  }
  assert.fail('Control unreachable by Tab: ' + (await target.getAttribute('name')));
}
async function typeField(page: Page, target: Locator, value: string) {
  await tabTo(page, target);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText(value);
}
async function activate(page: Page, target: Locator) {
  await tabTo(page, target);
  await page.keyboard.press('Enter');
}
async function focused(target: Locator) {
  await target.waitFor();
  assert.ok(await target.evaluate((node) => node === document.activeElement));
}

for (const width of [1440, 390]) {
  test(
    'keyboard customer journey, empty results and sold-out state at ' + width + 'px',
    async (t) => {
      const name = 'Programme recital ' + width;
      const event = await seeded({
        name,
        category: 'Chamber music',
        ticketPrice: '18.75',
        seatsAvailable: 4,
      });
      const closed = await seeded({
        name: 'Full studio ' + width,
        category: 'Dance',
        seatsAvailable: 0,
      });
      const page = await openBookingSite(t);
      await page.setViewportSize({ width, height: 844 });
      const email = randomUUID() + '@example.test';
      await typeField(page, page.getByLabel('Email'), email);
      await typeField(page, page.getByLabel('Password'), password);
      await activate(page, page.getByRole('button', { name: 'Create account' }));
      await page.getByText('Account created.', { exact: true }).waitFor();
      const login = page.getByRole('link', { name: 'Log in', exact: true });
      await focused(login);
      await page.keyboard.press('Enter');
      await page.getByRole('heading', { name: 'Log in', exact: true }).waitFor();
      assert.equal(await page.getByLabel('Email').inputValue(), email);
      await typeField(page, page.getByLabel('Password'), password);
      await activate(page, page.getByRole('button', { name: 'Log in', exact: true }));
      await focused(page.getByRole('heading', { name: 'Upcoming events' }));
      const unavailable = page.getByRole('listitem').filter({ hasText: closed.name });
      assert.ok(await unavailable.getByRole('button', { name: 'Book', exact: true }).isDisabled());
      await typeField(page, page.getByLabel('Event name', { exact: true }), 'missing-' + width);
      const toggle = page.getByRole('button', { name: 'Search and filter' });
      await activate(page, toggle);
      await activate(page, page.getByRole('button', { name: 'Apply filters' }));
      await page.getByText('No events match these filters.').waitFor();
      await focused(toggle);
      await activate(page, page.getByRole('button', { name: 'Show all events' }));
      await focused(page.getByLabel('Event name', { exact: true }));
      const card = page.getByRole('listitem').filter({ hasText: name });
      await typeField(page, card.getByLabel('Tickets'), '2');
      await card.getByText('Total 37.50', { exact: true }).waitFor();
      await activate(page, card.getByRole('button', { name: 'Book', exact: true }));
      await page.getByText('Booking confirmed.', { exact: true }).waitFor();
      const view = page.getByRole('button', { name: 'View receipt' });
      await focused(view);
      await page.keyboard.press('Enter');
      const receipt = page.getByRole('listitem').filter({ hasText: name });
      await receipt.getByText('Total 37.50', { exact: true }).waitFor();
      await activate(page, receipt.getByRole('button', { name: 'Cancel booking' }));
      await receipt.getByText('Cancelled', { exact: true }).waitFor();
      await focused(receipt.getByRole('heading', { name }));
      assert.equal(await seats(event.id), 4);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    },
  );

  test(
    'organizer can edit, add seats and return to the same event at ' + width + 'px',
    async (t) => {
      const user = await account('admin');
      const event = await seeded({ name: 'Roster ' + width });
      const page = await openBookingSite(t);
      await page.setViewportSize({ width, height: 844 });
      await loginPage(page, user.email);
      await activate(page, page.getByRole('button', { name: 'Manage events' }));
      const row = page.getByRole('listitem').filter({ hasText: event.name });
      await activate(page, row.getByRole('button', { name: 'Edit', exact: true }));
      await focused(page.getByRole('heading', { name: 'Edit event', exact: true }));
      await typeField(page, page.getByLabel('Venue', { exact: true }), 'Gallery ' + width);
      await activate(page, page.getByRole('button', { name: 'Save event' }));
      await row.getByText('Gallery ' + width, { exact: false }).waitFor();
      await focused(row.getByRole('button', { name: 'Edit', exact: true }));
      await typeField(page, row.getByLabel('Seats to add'), '2');
      await activate(page, row.getByRole('button', { name: 'Add seats', exact: true }));
      await row.getByText('Seats available: 6', { exact: true }).waitFor();
      await focused(row.getByRole('button', { name: 'Add seats' }));
      assert.equal(await seats(event.id), 6);
      await activate(page, page.getByRole('button', { name: 'New event' }));
      await fillEvent(page, 'ART-' + width);
      await page.getByLabel('Event name').fill('Matinee ' + width);
      await activate(page, page.getByRole('button', { name: 'Save event' }));
      const newRow = page.getByRole('listitem').filter({ hasText: 'Matinee ' + width });
      await focused(newRow.getByRole('button', { name: 'Edit', exact: true }));
      page.once('dialog', (dialog) => dialog.accept());
      await activate(page, newRow.getByRole('button', { name: 'Delete', exact: true }));
      await newRow.waitFor({ state: 'detached' });
      await focused(page.getByRole('button', { name: 'New event' }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    },
  );
}
