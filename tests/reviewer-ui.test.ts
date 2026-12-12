import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loginPage } from './browser-support.ts';
import { account, request, seeded } from './fixtures.ts';
import { openBookingSite } from './support.ts';

test('View receipt focuses the purchased booking even after a newer booking for the same event', async t => {
  const event = await seeded({ name: 'Repeat performance' });
  const customer = await account();
  const page = await openBookingSite(t);
  await loginPage(page, customer.email);
  const card = page.getByRole('listitem').filter({ hasText: event.name });
  const endpoint = 'events/' + event.id + '/book';
  const purchase = page.waitForResponse(r => r.url().endsWith('/api/' + endpoint) && r.status() === 201);
  await card.getByRole('button', { name: 'Book', exact: true }).click();
  const { id } = await (await purchase).json();
  // Another session buys the same event before this tab follows its confirmation.
  const newer = await request(endpoint, customer.token, 'POST', { tickets: 2 });
  assert.equal(newer.status, 201);
  assert.notEqual((await newer.json()).id, id);
  await card.getByRole('button', { name: 'View receipt' }).press('Enter');
  const receipts = page.getByRole('listitem').filter({ hasText: event.name });
  await receipts.nth(1).waitFor();
  const purchased = receipts.filter({ hasText: '1 ticket ×' });
  const heading = purchased.getByRole('heading', { name: event.name });
  assert.equal(await page.locator(':focus').textContent(), event.name, 'keyboard focus should leave the history title');
  assert.ok(await heading.evaluate(el => el === document.activeElement), 'focus should be on the older one-ticket receipt');
  const cancel = page.waitForResponse(r => r.url().endsWith('/api/bookings/' + id + '/cancel') && r.status() === 200);
  await purchased.getByRole('button', { name: 'Cancel booking' }).click();
  await cancel;
  await receipts.filter({ hasText: '2 tickets ×' }).getByText('Confirmed', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Events', exact: true }).click();
  await page.getByRole('button', { name: 'My bookings', exact: true }).click();
  await receipts.nth(1).waitFor();
  assert.equal(await page.locator(':focus').textContent(), 'My bookings');
});
