import type { Page } from 'playwright';
import { password } from './fixtures.ts';

export async function loginPage(page: Page, email: string) {
  await page.getByRole('link', { name: 'Log in' }).click();
  await page.getByRole('heading', { name: 'Log in' }).waitFor();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('heading', { name: 'Upcoming events' }).waitFor();
}

export const showYear = new Date().getFullYear() + 1;

export async function fillEvent(page: Page, code: string) {
  const fields = {
    'Event code': code,
    'Event name': 'Night Music at the Observatory',
    Venue: 'Meridian Hall',
    Category: 'Chamber music',
    'Start time': showYear + '-06-12T19:30',
    'Ticket price': '18.75',
    'Available seats': '4',
  };
  for (const [label, value] of Object.entries(fields))
    await page.getByLabel(label, { exact: true }).fill(value);
}
