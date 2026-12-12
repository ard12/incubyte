import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { verify } from '@node-rs/argon2';
import EmbeddedPostgres from 'embedded-postgres';
import getPort from 'get-port';
import { Pool } from 'pg';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { createApp } from '../api/app.ts';
import { migrate } from '../api/database.ts';

let postgres: EmbeddedPostgres;
let db: Pool;
let api: Server;
let apiUrl: string;
const password = 'local test passphrase';

before(async () => {
  const port = await getPort({ host: '127.0.0.1' });
  const dbPassword = randomBytes(16).toString('hex');
  postgres = new EmbeddedPostgres({
    databaseDir: await mkdtemp(join(tmpdir(), 'tickets-test-')),
    port, password: dbPassword, persistent: false,
    onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  const connectionString = `postgresql://postgres:${dbPassword}@127.0.0.1:${port}/postgres`;
  await migrate(connectionString);
  db = new Pool({ connectionString });
  api = createApp(db).listen(0, '127.0.0.1');
  await once(api, 'listening');
  apiUrl = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
});

after(async () => {
  if (api?.listening) await new Promise<void>(resolve => api.close(() => resolve()));
  await db?.end();
  await postgres?.stop();
});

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
  const web = await createServer({
    configFile: 'web/vite.config.ts',
    server: { port: 0, proxy: { '/api': apiUrl }, hmr: false },
    logLevel: 'error',
  });
  t.after(() => web.close());
  await web.listen();
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(web.resolvedUrls!.local[0]);
  const email = 'visitor@example.test';
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('status').getByText('Account created.').waitFor();
  await savedAccount(email);
});
