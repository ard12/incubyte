import assert from 'node:assert/strict';
import { test } from 'node:test';
import { account } from './fixtures.ts';
import { db, openBookingSite } from './support.ts';
import { loginPage, fillEvent } from './browser-support.ts';

test('admin manages the complete event lifecycle in Chrome', async (t) => {
  const admin = await account('admin'),
    page = await openBookingSite(t);
  await loginPage(page, admin.email);
  await page.getByRole('button', { name: 'Manage events' }).click();
  await page.getByRole('button', { name: 'New event' }).click();
  await fillEvent(page, 'MERIDIAN');
  await page.getByRole('button', { name: 'Save event' }).click();
  await page.getByRole('heading', { name: 'Night Music at the Observatory' }).waitFor();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Event name').fill('Observatory after dark');
  await page.getByRole('button', { name: 'Save event' }).click();
  await page.getByRole('heading', { name: 'Observatory after dark' }).waitFor();
  await page.getByLabel('Seats to add').fill('3');
  await page.getByRole('button', { name: 'Add seats' }).click();
  await page.getByText('Seats available: 7', { exact: true }).waitFor();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByText('No events to manage.').waitFor();
  assert.equal((await db.query("SELECT id FROM events WHERE code='MERIDIAN'")).rowCount, 0);
});
