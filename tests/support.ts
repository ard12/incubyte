import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, type TestContext } from 'node:test';
import EmbeddedPostgres from 'embedded-postgres';
import getPort from 'get-port';
import { Pool } from 'pg';
import { chromium, type Browser } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { createApp } from '../api/app.ts';
import { migrate } from '../api/database.ts';

let postgres: EmbeddedPostgres;
let databaseDir: string;
export let db: Pool;
let api: Server;
let web: ViteDevServer | undefined;
let browser: Browser | undefined;
export let apiUrl: string;

before(async () => {
  const port = await getPort({ host: '127.0.0.1' });
  const dbPassword = randomBytes(16).toString('hex');
  databaseDir = await mkdtemp(join(await realpath(tmpdir()), 'tickets-test-'));
  postgres = new EmbeddedPostgres({
    databaseDir,
    port, password: dbPassword, persistent: true,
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
  await browser?.close();
  await web?.close();
  if (api?.listening) await new Promise<void>(resolve => api.close(() => resolve()));
  await db?.end();
  await postgres?.stop();
  if (databaseDir) {
    const target = await realpath(databaseDir);
    if (target !== databaseDir || dirname(target) !== await realpath(tmpdir())) {
      throw new Error('Unexpected temporary database path.');
    }
    // Windows can briefly retain handles after the PostgreSQL process exits.
    await rm(target, { recursive: true, maxRetries: 10, retryDelay: 150 });
  }
});

export async function openBookingSite(t: TestContext) {
  if (!web) {
    web = await createServer({
      configFile: 'web/vite.config.ts',
      server: { port: 0, proxy: { '/api': apiUrl }, hmr: false, watch: null },
      logLevel: 'error',
    });
    await web.listen();
  }
  browser ??= await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  const context = await browser.newContext();
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(web.resolvedUrls!.local[0]);
  return page;
}
