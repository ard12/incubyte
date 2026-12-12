import assert from 'node:assert/strict';
import { test } from 'node:test';
import { account, request, seats, seeded } from './fixtures.ts';
import { db } from './support.ts';

async function reservation() {
  const e = await seeded(),
    owner = await account();
  const response = await request('events/' + e.id + '/book', owner.token, 'POST', { tickets: 3 });
  assert.equal(response.status, 201);
  const { id } = await response.json();
  return {
    e,
    owner,
    id,
    cancel: (token?: string) => request('bookings/' + id + '/cancel', token, 'POST'),
  };
}

test('cancellation is private and simultaneous requests restore seats exactly once', async () => {
  const { e, owner, id, cancel } = await reservation();
  const other = await account(),
    admin = await account('admin');
  assert.equal((await cancel()).status, 401);
  for (const actor of [other, admin]) assert.equal((await cancel(actor.token)).status, 404);
  assert.equal(await seats(e.id), 1);
  const results = await Promise.all([cancel(owner.token), cancel(owner.token)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await seats(e.id), 4);
  const history = await (await request('bookings/me', owner.token)).json();
  assert.equal(history[0].id, id);
  assert.equal(history[0].status, 'cancelled');
  assert.equal((await request('events/' + e.id, admin.token, 'DELETE')).status, 409);
});

test('cancelling a started booking leaves its status and seats unchanged', async () => {
  const { e, owner, id, cancel } = await reservation();
  await db.query('UPDATE events SET starts_at=clock_timestamp() WHERE id=$1', [e.id]);
  assert.equal((await cancel(owner.token)).status, 409);
  assert.equal(await seats(e.id), 1);
  assert.equal(
    (await db.query('SELECT status FROM bookings WHERE id=$1', [id])).rows[0].status,
    'confirmed',
  );
});

test('capacity additions preserve space to restore outstanding tickets', async () => {
  const { e } = await reservation(),
    admin = await account('admin');
  const response = await request('events/' + e.id + '/add-seats', admin.token, 'POST', {
    seats: 2147483644,
  });
  assert.equal(response.status, 409);
  assert.equal(await seats(e.id), 1);
});
