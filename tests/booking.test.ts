import assert from 'node:assert/strict';
import { test } from 'node:test';
import { account, request, seats, seeded } from './fixtures.ts';
import { db } from './support.ts';

const book = (id: string, token: string, tickets: unknown) =>
  request('events/' + id + '/book', token, 'POST', { tickets });

test('booking snapshots price and total and appears only in the owner history', async () => {
  const owner = await account(),
    other = await account();
  const e = await seeded();
  const result = await book(e.id, owner.token, 3);
  assert.equal(result.status, 201);
  const booking = await result.json();
  assert.equal(await seats(e.id), 1);
  await db.query('UPDATE events SET ticket_price=50 WHERE id=$1', [e.id]);
  const history = await request('bookings/me', owner.token);
  assert.equal(history.status, 200);
  const [item] = await history.json();
  assert.equal(item.id, booking.id);
  assert.equal(item.eventId, e.id);
  assert.equal(item.tickets, 3);
  assert.equal(item.ticketPrice, '22.35');
  assert.equal(item.totalPrice, '67.05');
  assert.equal(item.status, 'confirmed');
  assert.ok(Number.isFinite(Date.parse(item.bookedAt)));
  assert.deepEqual(await (await request('bookings/me', other.token)).json(), []);
  const admin = await account('admin');
  assert.equal((await request('events/' + e.id, admin.token, 'DELETE')).status, 409);
});

test('invalid ticket counts, sold-out and past events never change inventory or history', async () => {
  const { token } = await account();
  const e = await seeded();
  for (const value of [0, -1, 1.5, '2', null, 5, 2147483648]) {
    const response = await book(e.id, token, value);
    assert.ok([400, 409].includes(response.status));
    assert.equal(typeof (await response.json()).error, 'string');
    assert.equal(await seats(e.id), 4);
  }
  for (const overrides of [{ seatsAvailable: 0 }, { startsAt: '2000-01-01T00:00:00Z' }]) {
    const unavailable = await seeded(overrides);
    assert.equal((await book(unavailable.id, token, 1)).status, 409);
    assert.equal(await seats(unavailable.id), unavailable.seatsAvailable);
  }
  assert.deepEqual(await (await request('bookings/me', token)).json(), []);
});

test('exactly one simultaneous last-seat purchase commits', async () => {
  const a = await account(),
    b = await account();
  const e = await seeded({ seatsAvailable: 1 });
  const responses = await Promise.all([book(e.id, a.token, 1), book(e.id, b.token, 1)]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await seats(e.id), 0);
  assert.equal((await db.query('SELECT id FROM bookings WHERE event_id=$1', [e.id])).rowCount, 1);
});

test('the database booking window closes exactly at the event start', async () => {
  const { rows } = await db.query(`SELECT booking_open(now(), now()) AS at_start,
    booking_open(now(), now()-interval '1 microsecond') AS before_start,
    booking_open(now(), now()+interval '1 microsecond') AS after_start`);
  assert.deepEqual(rows[0], { at_start: false, before_start: true, after_start: false });
});

test('booking and history require a session', async () => {
  const e = await seeded();
  assert.equal(
    (await request('events/' + e.id + '/book', undefined, 'POST', { tickets: 1 })).status,
    401,
  );
  assert.equal((await request('bookings/me')).status, 401);
  assert.equal(await seats(e.id), 4);
});
