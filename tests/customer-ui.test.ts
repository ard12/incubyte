import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Page } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { account, seeded, seats } from './fixtures.ts';
import { db, openBookingSite } from './support.ts';
import { request } from './fixtures.ts';
import { loginPage, fillEvent, showYear } from './browser-support.ts';

async function capture(page: Page, name: string) {
  if (!process.env.CAPTURE_REVIEW) return;
  await mkdir('docs/screenshots', { recursive: true });
  await page.screenshot({
    path: 'docs/screenshots/' + name + '.png',
    fullPage: true,
    animations: 'disabled',
  });
}

test('booking and cancellation controls close at the exact start in an open tab', async t => {
  const base = Date.now();
  const start = base + 60123;
  const event = await seeded({name:'Boundary recital', startsAt:new Date(start).toISOString()});
  const customer = await account();
  assert.equal((await request('events/'+event.id+'/book',customer.token,'POST',{tickets:1})).status,201);
  for (const screen of ['Events','My bookings']) {
    const page = await openBookingSite(t);
    await page.clock.install({time:new Date(base-2000)});
    await page.clock.pauseAt(new Date(base));
    await loginPage(page,customer.email);
    if (screen==='My bookings') await page.getByRole('button',{name:screen}).click();
    const row = page.getByRole('listitem').filter({hasText:'Boundary recital'});
    const control = row.getByRole('button',{name:screen==='Events'?'Book':'Cancel booking',exact:true});
    await control.waitFor();
    await page.clock.fastForward(60122);
    assert.ok(await control.isEnabled());
    await page.clock.runFor(1);
    if (screen==='Events') assert.ok(await control.isDisabled());
    else assert.equal(await control.count(),0);
  }
});

test('admin publishes an event and a customer searches, books and cancels it', async (t) => {
  const admin = await account('admin'),
    customer = await account();
  const staff = await openBookingSite(t);
  await loginPage(staff, admin.email);
  await staff.getByRole('button', { name: 'Manage events' }).click();
  await staff.getByRole('button', { name: 'New event' }).click();
  await fillEvent(staff, 'OBS-NIGHT');
  await capture(staff, 'event-editor');
  await staff.getByRole('button', { name: 'Save event' }).click();
  await staff.getByRole('heading', { name: 'Night Music at the Observatory' }).waitFor();
  const id = (await db.query("SELECT id FROM events WHERE code='OBS-NIGHT'")).rows[0].id;
  await seeded({
    code: 'CLAY-STUDIO',
    name: 'Ceramic futures',
    venue: 'Warehouse Eight',
    category: 'Exhibition',
  });
  const page = await openBookingSite(t);
  await loginPage(page, customer.email);
  assert.equal(await page.getByRole('button', { name: 'Manage events' }).count(), 0);
  await page.getByText('Search and filter', { exact: true }).click();
  for (const [label, value] of Object.entries({
    'Event name': 'Night Music',
    Venue: 'Meridian',
    Category: 'Chamber',
    'From date': showYear + '-06-01',
    'To date': showYear + '-06-30',
    'Minimum price': '18',
    'Maximum price': '19',
  })) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  const searched = page.waitForResponse(
    (r) => r.url().includes('/api/events/search?') && r.status() === 200,
  );
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await searched;
  const card = page.getByRole('listitem').filter({ hasText: 'Night Music at the Observatory' });
  await card.waitFor();
  assert.equal(await page.getByRole('heading', { name: 'Ceramic futures' }).count(), 0);
  await card.getByLabel('Tickets').fill('2');
  await capture(page, 'event-search');
  await card.getByRole('button', { name: 'Book', exact: true }).click();
  await card.getByText('Seats available: 2', { exact: true }).waitFor();
  assert.equal(await seats(id), 2);
  await page.getByRole('button', { name: 'My bookings' }).click();
  await page.getByText('Total 37.50', { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await capture(page, 'my-bookings-mobile');
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByText('Cancelled', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Cancel booking' }).count(), 0);
  assert.equal(await seats(id), 4);
  await staff.getByRole('button', { name: 'Events', exact: true }).click();
  await staff.getByRole('button', { name: 'Manage events' }).click();
  await staff
    .getByRole('listitem')
    .filter({ hasText: 'Night Music at the Observatory' })
    .getByText('Seats available: 4')
    .waitFor();
  await capture(staff, 'manage-events');
});

test('sold-out and newly started event cards disable booking in an open tab', async (t) => {
  await seeded({ name: 'Full house', seatsAvailable: 0 });
  const soon = await seeded({
    name: 'Doors closing',
    startsAt: new Date(Date.now() + 300000).toISOString(),
  });
  const customer = await account(),
    page = await openBookingSite(t);
  await page.clock.install();
  await loginPage(page, customer.email);
  const full = page.getByRole('listitem').filter({ hasText: 'Full house' });
  const closing = page.getByRole('listitem').filter({ hasText: 'Doors closing' });
  await full.getByRole('button', { name: 'Book', exact: true }).waitFor();
  assert.ok(await full.getByRole('button', { name: 'Book', exact: true }).isDisabled());
  assert.ok(await closing.getByRole('button', { name: 'Book', exact: true }).isEnabled());
  await page.clock.fastForward(301000);
  await closing.getByText('Event started', { exact: true }).waitFor();
  assert.ok(await closing.getByRole('button', { name: 'Book', exact: true }).isDisabled());
  assert.equal(await seats(soon.id), 4);
});
