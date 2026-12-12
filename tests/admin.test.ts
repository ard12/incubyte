import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { account, request, sample, seeded, seats } from './fixtures.ts';
import { db } from './support.ts';

test('operator can grant admin to an existing registered account', async () => {
  const user = await account();
  execFileSync(process.execPath, ['api/grant-admin.ts', user.email], {
    env: { ...process.env, DATABASE_URL: db.options.connectionString },
  });
  assert.equal((await (await request('auth/me', user.token)).json()).role, 'admin');
});

test('event management requires an authenticated administrator', async () => {
  const event = await seeded();
  const customer = await account();
  for (const [method, path] of [
    ['POST', 'events'],
    ['PUT', 'events/' + event.id],
    ['DELETE', 'events/' + event.id],
    ['POST', 'events/' + event.id + '/add-seats'],
  ]) {
    for (const [token, status] of [
      [undefined, 401],
      [customer.token, 403],
    ] as const) {
      assert.equal((await request(path, token, method, event)).status, status);
    }
  }
  assert.equal(await seats(event.id), 4);
});

test('admin creates, edits, adds seats and deletes an event', async () => {
  const { token } = await account('admin');
  const payload = sample();
  const created = await request('events', token, 'POST', payload);
  assert.equal(created.status, 201);
  const event = await created.json();
  const path = 'events/' + event.id;
  assert.equal(
    (await request(path, token, 'PUT', { ...payload, name: 'Evening quartet' })).status,
    200,
  );
  assert.equal((await request(path + '/add-seats', token, 'POST', { seats: 3 })).status, 200);
  assert.equal(await seats(event.id), 7);
  const rows = (await db.query('SELECT name FROM events WHERE id=$1', [event.id])).rows;
  assert.equal(rows[0].name, 'Evening quartet');
  assert.equal((await request(path, token, 'DELETE')).status, 204);
  assert.equal((await db.query('SELECT id FROM events WHERE id=$1', [event.id])).rowCount, 0);
});

test('duplicate codes on create and update leave existing events unchanged', async () => {
  const { token } = await account('admin');
  const a = await seeded(),
    b = await seeded();
  for (const [path, method] of [
    ['events', 'POST'],
    ['events/' + b.id, 'PUT'],
  ]) {
    const response = await request(path, token, method, { ...b, code: a.code });
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /code/i);
  }
  assert.equal(
    (await db.query('SELECT code FROM events WHERE id=$1', [b.id])).rows[0].code,
    b.code,
  );
});

test('invalid inventory increments leave seats unchanged', async () => {
  const { token } = await account('admin');
  const e = await seeded();
  for (const n of [0, -1, 0.5, '1', null, 2147483647]) {
    const response = await request('events/' + e.id + '/add-seats', token, 'POST', { seats: n });
    assert.ok([400, 409].includes(response.status));
    assert.equal(await seats(e.id), 4);
  }
});
