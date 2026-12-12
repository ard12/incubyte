import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { apiUrl, db } from './support.ts';

export const password = 'local assessment passphrase';
export function request(path: string, token?: string, method = 'GET', body?: unknown) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  return fetch(apiUrl + '/api/' + path, { method, headers, body: JSON.stringify(body) });
}

export async function account(role = 'user') {
  const email = randomUUID() + '@example.test';
  const reg = await request('auth/register', undefined, 'POST', { email, password });
  assert.equal(reg.status, 201);
  if (role === 'admin') await db.query("UPDATE users SET role='admin' WHERE email=$1", [email]);
  const login = await request('auth/login', undefined, 'POST', { email, password });
  return { email, token: (await login.json()).token as string };
}

export function sample(overrides = {}) {
  return {
    code: randomUUID(),
    name: 'Nocturne quartet',
    venue: 'Town Hall',
    category: 'Concert',
    startsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
    ticketPrice: '22.35',
    seatsAvailable: 4,
    ...overrides,
  };
}

export async function seeded(overrides = {}) {
  const e = sample(overrides);
  const { rows } = await db.query(
    'INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats_available) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',
    [e.code, e.name, e.venue, e.category, e.startsAt, e.ticketPrice, e.seatsAvailable],
  );
  return { ...e, id: rows[0].id as string };
}

export async function seats(id: string) {
  return (await db.query('SELECT seats_available FROM events WHERE id=$1', [id])).rows[0]
    .seats_available;
}
