import { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import { HttpError, quantity } from './http.ts';
import { bookTickets } from './booking.ts';
import { lockEvent, transaction } from './inventory.ts';

export const eventFields =
  'id, code, name, venue, category, starts_at AS "startsAt", ticket_price AS "ticketPrice", seats_available AS "seatsAvailable"';

const adminOnly: RequestHandler = (_req, res, next) => {
  if (res.locals.role !== 'admin') throw new HttpError(403, 'Administrator access required.');
  next();
};

function details(body: Record<string, unknown> = {}) {
  const fields = ['code', 'name', 'venue', 'category'].map((key) => {
    const value = body[key];
    if (typeof value !== 'string' || !value.trim() || value.length > 240 || value.includes('\0'))
      throw new HttpError(400, 'A valid ' + key + ' is required.');
    return value.trim();
  });
  if (typeof body.startsAt !== 'string' || !Number.isFinite(Date.parse(body.startsAt)))
    throw new HttpError(400, 'Choose a valid start time.');
  if (
    !['string', 'number'].includes(typeof body.ticketPrice) ||
    !/^\d{1,10}(\.\d{1,2})?$/.test(String(body.ticketPrice))
  )
    throw new HttpError(400, 'Use a nonnegative price with up to two decimal places.');
  return [...fields, new Date(body.startsAt), body.ticketPrice];
}

export function eventRouter(db: Pool) {
  const router = Router();
  router.post('/:id/book', bookTickets(db));
  router.get(['/', '/search'], async (req, res) => {
    const param = (key: string) => {
      const value = req.query[key];
      if (value === undefined || value === '') return null;
      if (typeof value !== 'string' || value.includes('\0'))
        throw new HttpError(400, 'Invalid ' + key + ' filter.');
      return value.trim();
    };
    const date = (key: string) => {
      const value = param(key);
      if (value === null) return null;
      if (!Number.isFinite(Date.parse(value))) throw new HttpError(400, 'Invalid date range.');
      return new Date(value);
    };
    const price = (key: string) => {
      const value = param(key);
      if (value === null) return null;
      if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) throw new HttpError(400, 'Invalid price range.');
      return Number(value);
    };
    const from = date('from'),
      to = date('to'),
      min = price('minPrice'),
      max = price('maxPrice');
    if ((from && to && from > to) || (min !== null && max !== null && min > max))
      throw new HttpError(400, 'Range bounds are reversed.');
    const { rows } = await db.query(
      `SELECT ${eventFields} FROM events WHERE starts_at > now()
      AND strpos(lower(name), lower(coalesce($1,''))) > 0
      AND strpos(lower(venue), lower(coalesce($2,''))) > 0
      AND strpos(lower(category), lower(coalesce($3,''))) > 0
      AND ($4::timestamptz IS NULL OR starts_at >= $4)
      AND ($5::timestamptz IS NULL OR starts_at <= $5)
      AND ($6::numeric IS NULL OR ticket_price >= $6)
      AND ($7::numeric IS NULL OR ticket_price <= $7)
      ORDER BY starts_at, code`,
      [param('name'), param('venue'), param('category'), from, to, min, max],
    );
    res.json(rows);
  });
  router.get('/manage', adminOnly, async (_req, res) => {
    res.json(
      (await db.query('SELECT ' + eventFields + ' FROM events ORDER BY starts_at, code')).rows,
    );
  });
  router.post('/', adminOnly, async (req, res) => {
    const fields = details(req.body ?? {});
    const initial = quantity(req.body?.seatsAvailable, 'Seats', 0);
    const result = await db.query(
      'INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats_available) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING ' +
        eventFields,
      [...fields, initial],
    );
    res.status(201).json(result.rows[0]);
  });
  router.put('/:id', adminOnly, async (req, res) => {
    const result = await db.query(
      'UPDATE events SET code=$1,name=$2,venue=$3,category=$4,starts_at=$5,ticket_price=$6 WHERE id=$7 RETURNING ' +
        eventFields,
      [...details(req.body ?? {}), req.params.id],
    );
    if (!result.rowCount) throw new HttpError(404, 'Event not found.');
    res.json(result.rows[0]);
  });
  router.post('/:id/add-seats', adminOnly, async (req, res) => {
    const count = quantity(req.body?.seats, 'Seats');
    const event = await transaction(db, async (client) => {
      await lockEvent(client, req.params.id);
      const result = await client.query(
        `UPDATE events SET seats_available=seats_available+$1 WHERE id=$2
        AND seats_available::bigint+$1+(SELECT coalesce(sum(tickets),0) FROM bookings WHERE event_id=$2 AND status='confirmed') <= 2147483647
        RETURNING ${eventFields}`,
        [count, req.params.id],
      );
      if (!result.rowCount) throw new HttpError(409, 'Total capacity exceeds the supported range.');
      return result.rows[0];
    });
    res.json(event);
  });
  router.delete('/:id', adminOnly, async (req, res) => {
    const result = await db.query('DELETE FROM events WHERE id=$1', [req.params.id]);
    if (!result.rowCount) throw new HttpError(404, 'Event not found.');
    res.sendStatus(204);
  });
  return router;
}
