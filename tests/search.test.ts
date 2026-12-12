import assert from 'node:assert/strict';
import { test } from 'node:test';
import { account, seeded, request } from './fixtures.ts';

test('upcoming search applies each inclusive filter and their intersection', async () => {
  const { token } = await account();
  const soon = await seeded({
    name: 'Glass Quartet',
    venue: 'North Hall',
    category: 'Chamber',
    ticketPrice: '15.50',
  });
  const later = await seeded({
    name: 'City Dance',
    venue: 'South Stage',
    category: 'Ballet',
    ticketPrice: '25.00',
    startsAt: new Date(Date.now() + 10 * 86400000).toISOString(),
  });
  await seeded({
    name: 'Glass Quartet',
    venue: 'North Hall',
    category: 'Chamber',
    startsAt: '2000-01-01T00:00:00Z',
  });
  for (const filter of [
    { name: 'quart' },
    { venue: 'NORTH' },
    { category: 'chamber' },
    { to: soon.startsAt },
    { maxPrice: '15.50' },
    {
      from: soon.startsAt,
      to: soon.startsAt,
      minPrice: '15.50',
      maxPrice: '15.50',
      name: 'glass',
      venue: 'hall',
      category: 'chamber',
    },
  ]) {
    const query = new URLSearchParams(Object.entries(filter));
    const response = await request('events/search?' + query, token);
    assert.equal(response.status, 200);
    assert.deepEqual(
      (await response.json()).map((e: { id: string }) => e.id),
      [soon.id],
    );
  }
  for (const filter of [{ minPrice: '25.00' }, { from: later.startsAt }]) {
    const response = await request(
      'events/search?' + new URLSearchParams(Object.entries(filter)),
      token,
    );
    assert.deepEqual(
      (await response.json()).map((e: { id: string }) => e.id),
      [later.id],
    );
  }
  assert.equal((await request('events/search')).status, 401);
  for (const q of [
    'from=no',
    'minPrice=-1',
    'minPrice=20&maxPrice=2',
    'from=2040-01-01&to=2030-01-01',
  ]) {
    assert.equal((await request('events/search?' + q, token)).status, 400);
  }
});
