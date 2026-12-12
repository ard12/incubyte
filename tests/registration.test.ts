import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verify } from '@node-rs/argon2';
import { apiUrl, db, openBookingSite } from './support.ts';

const password = 'local test passphrase';

async function savedAccount(email: string) {
  const { rows } = await db.query('SELECT id, email, role, password_hash FROM users WHERE email = $1', [email]);
  assert.equal(rows.length, 1);
  const account = rows[0];
  assert.equal(account.role, 'user');
  assert.ok(await verify(account.password_hash, password), 'stored hash must verify the submitted password');
  return { id: account.id, email: account.email, role: account.role };
}

test('public registration persists a regular user even when the request asks for admin', async () => {
  const email = 'role-request@example.test';
  const response = await fetch(`${apiUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, role: 'admin' }),
  });
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), await savedAccount(email));
});

test('a visitor can register a regular account using the SPA', async t => {
  const page = await openBookingSite(t);
  const email = 'visitor@example.test';
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('status').getByText('Account created.').waitFor();
  await savedAccount(email);
});
