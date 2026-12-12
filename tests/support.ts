import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, type TestContext } from 'node:test';
import EmbeddedPostgres from 'embedded-postgres';
import getPort from 'get-port';
import { Pool } from 'pg';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { createApp } from '../api/app.ts';
import { migrate } from '../api/database.ts';

let postgres: EmbeddedPostgres;
export let db: Pool;
let api: Server;
export let apiUrl: string;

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

export async function openBookingSite(t: TestContext) {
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
  return page;
}
