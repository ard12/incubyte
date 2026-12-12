import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';

export function databaseUrl() {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in .env or the environment.');
  return process.env.DATABASE_URL;
}

export async function migrate(url: string) {
  await runner({
    databaseUrl: url,
    dir: fileURLToPath(new URL('./migrations/', import.meta.url)),
    direction: 'up',
    migrationsTable: 'schema_migrations',
    count: Infinity,
  });
}
