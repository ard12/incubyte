import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { randomBytes } from 'node:crypto';
import { apiUrl, db, openBookingSite } from './support.ts';

const password = 'concert passphrase';

function postCredentials(endpoint: 'register' | 'login', email: string, secret = password) {
  return fetch(`${apiUrl}/api/auth/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: secret }),
  });
}

test('a registered user can log in and receive a bearer token', async () => {
  const email = 'listener@example.test';
  assert.equal((await postCredentials('register', email)).status, 201);
  const response = await postCredentials('login', '  Listener@Example.Test  ');
  assert.equal(response.status, 200);
  const { token } = await response.json();
  assert.equal(typeof token, 'string');
  assert.ok(token.length >= 32);
});

for (const scenario of ['wrong password', 'unknown account'] as const) {
  test(`login rejects invalid credentials (${scenario})`, async () => {
    const email = scenario === 'wrong password' ? 'known@example.test' : 'unknown@example.test';
    if (scenario === 'wrong password') assert.equal((await postCredentials('register', email)).status, 201);
    const response = await postCredentials('login', email, 'incorrect password');
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Invalid email or password.' });
  });
}

async function loginNewUser(email: string) {
  assert.equal((await postCredentials('register', email)).status, 201);
  const login = await postCredentials('login', email);
  assert.equal(login.status, 200);
  return (await login.json()).token as string;
}

function getEvents(token?: string) {
  return fetch(`${apiUrl}/api/events`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

for (const state of ['missing', 'invalid', 'expired'] as const) {
  test(`events denies access when the token is ${state}`, async () => {
    let token: string | undefined;
    if (state === 'invalid') token = randomBytes(32).toString('base64url');
    if (state === 'expired') {
      const email = 'expired@example.test';
      token = await loginNewUser(email);
      const result = await db.query(
        `UPDATE sessions SET expires_at = now() - interval '1 second'
         WHERE user_id = (SELECT id FROM users WHERE email = $1)`, [email],
      );
      assert.equal(result.rowCount, 1);
    }
    const response = await getEvents(token);
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('www-authenticate'), 'Bearer');
  });
}

test('a current session can request an empty events list', async () => {
  const response = await getEvents(await loginNewUser('empty@example.test'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
});

async function seedEvents(t: TestContext) {
  const { rows } = await db.query(`
    INSERT INTO events (code, name, venue, category, starts_at, ticket_price, seats_available)
    VALUES ('LATE', 'Closing concert', 'West Hall', 'Music', now() + interval '2 days', 18.00, 0),
           ('PAST', 'Yesterday in concert', 'West Hall', 'Music', now() - interval '1 day', 12.00, 1),
           ('SOON', 'Afternoon recital', 'East Hall', 'Music', now() + interval '1 day', 15.50, 4)
    RETURNING id, code, starts_at
  `);
  t.after(async () => {
    await db.query('DELETE FROM events WHERE id = ANY($1::uuid[])', [rows.map(row => row.id)]);
  });
  return rows;
}

test('events lists only upcoming performances in date order with ticket details', async t => {
  const token = await loginNewUser('calendar@example.test');
  const seeds = await seedEvents(t);
  const response = await getEvents(token);
  assert.equal(response.status, 200);
  const events = await response.json();
  assert.deepEqual(events.map((event: { code: string }) => event.code), ['SOON', 'LATE']);
  const first = seeds.find(row => row.code === 'SOON');
  assert.deepEqual(events[0], {
    id: first.id, code: 'SOON', name: 'Afternoon recital', venue: 'East Hall', category: 'Music',
    startsAt: first.starts_at.toISOString(), ticketPrice: '15.50', seatsAvailable: 4,
  });
});

test('a visitor registers, logs in and sees upcoming events in the browser', async t => {
  await seedEvents(t);
  const page = await openBookingSite(t);
  const email = 'concertgoer@example.test';
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('Account created.').waitFor();
  await page.getByRole('link', { name: 'Log in' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('heading', { name: 'Upcoming events' }).waitFor();
  await page.getByRole('heading', { name: 'Closing concert' }).waitFor();
  assert.deepEqual(await page.getByRole('listitem').getByRole('heading').allTextContents(),
    ['Afternoon recital', 'Closing concert']);
  assert.equal(await page.getByText('Yesterday in concert').count(), 0);
});

test('the browser supports a login retry and shows the empty dashboard', async t => {
  const email = 'quiet-calendar@example.test';
  assert.equal((await postCredentials('register', email)).status, 201);
  const page = await openBookingSite(t);
  await page.getByRole('link', { name: 'Log in' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('incorrect password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('alert').getByText('Invalid email or password.').waitFor();
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('heading', { name: 'Upcoming events' }).waitFor();
  await page.getByText('No upcoming events.').waitFor();
  assert.equal(await page.getByRole('listitem').count(), 0);
});
