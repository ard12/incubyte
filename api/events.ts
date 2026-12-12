import { Router, type RequestHandler } from 'express';
import type { Pool } from 'pg';
import { HttpError, quantity } from './http.ts';

export const eventFields = 'id, code, name, venue, category, starts_at AS "startsAt", ticket_price AS "ticketPrice", seats_available AS "seatsAvailable"';

const adminOnly: RequestHandler = (_req, res, next) => {
  if (res.locals.role !== 'admin') throw new HttpError(403, 'Administrator access required.');
  next();
};

function details(body: Record<string, unknown> = {}) {
  const fields = ['code','name','venue','category'].map(key => {
    const value = body[key];
    if (typeof value !== 'string' || !value.trim() || value.length > 240 || value.includes('\0')) throw new HttpError(400, 'A valid ' + key + ' is required.');
    return value.trim();
  });
  if (typeof body.startsAt !== 'string' || !Number.isFinite(Date.parse(body.startsAt))) throw new HttpError(400, 'Choose a valid start time.');
  if (!['string','number'].includes(typeof body.ticketPrice) || !/^\d{1,10}(\.\d{1,2})?$/.test(String(body.ticketPrice))) throw new HttpError(400, 'Use a nonnegative price with up to two decimal places.');
  return [...fields, new Date(body.startsAt), body.ticketPrice];
}

export function eventRouter(db: Pool) {
  const router = Router();
  router.get('/', async (_req,res) => {
    const { rows } = await db.query('SELECT ' + eventFields + ' FROM events WHERE starts_at > now() ORDER BY starts_at, code');
    res.json(rows);
  });
  router.get('/manage', adminOnly, async (_req,res) => {
    res.json((await db.query('SELECT ' + eventFields + ' FROM events ORDER BY starts_at, code')).rows);
  });
  router.post('/', adminOnly, async (req,res) => {
    const fields = details(req.body ?? {});
    const initial = quantity(req.body?.seatsAvailable, 'Seats', 0);
    const result = await db.query('INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats_available) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING ' + eventFields, [...fields,initial]);
    res.status(201).json(result.rows[0]);
  });
  router.put('/:id', adminOnly, async (req,res) => {
    const result = await db.query('UPDATE events SET code=$1,name=$2,venue=$3,category=$4,starts_at=$5,ticket_price=$6 WHERE id=$7 RETURNING ' + eventFields, [...details(req.body ?? {}),req.params.id]);
    if (!result.rowCount) throw new HttpError(404,'Event not found.');
    res.json(result.rows[0]);
  });
  router.post('/:id/add-seats', adminOnly, async (req,res) => {
    const count = quantity(req.body?.seats, 'Seats');
    const result = await db.query('UPDATE events SET seats_available = seats_available + $1 WHERE id=$2 RETURNING ' + eventFields, [count,req.params.id]);
    if (!result.rowCount) throw new HttpError(404,'Event not found.');
    res.json(result.rows[0]);
  });
  router.delete('/:id', adminOnly, async (req,res) => {
    const result = await db.query('DELETE FROM events WHERE id=$1',[req.params.id]);
    if (!result.rowCount) throw new HttpError(404,'Event not found.');
    res.sendStatus(204);
  });
  return router;
}
