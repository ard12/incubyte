import type { Pool, PoolClient } from 'pg';
import { HttpError } from './http.ts';

export async function transaction<T>(db: Pool, run: (client: PoolClient) => Promise<T>) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function lockEvent(client: PoolClient, id: string) {
  const event = await client.query<{ seats_available: number }>(
    'SELECT seats_available FROM events WHERE id=$1 FOR UPDATE', [id],
  );
  if (!event.rowCount) throw new HttpError(404, 'Event not found.');
  return event.rows[0].seats_available;
}
