import { Router, type RequestHandler } from 'express';
import type { Pool, PoolClient } from 'pg';
import { HttpError, quantity } from './http.ts';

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
  const event = await client.query('SELECT id FROM events WHERE id=$1 FOR UPDATE',[id]);
  if (!event.rowCount) throw new HttpError(404, 'Event not found.');
}

export function bookTickets(db: Pool): RequestHandler {
  return async (req,res) => {
    const count = quantity(req.body?.tickets, 'Ticket count');
    const id = String(req.params.id);
    const booking = await transaction(db, async client => {
      await lockEvent(client,id);
      const event = await client.query(`UPDATE events SET seats_available=seats_available-$2
        WHERE id=$1 AND seats_available >= $2 AND booking_open(starts_at,clock_timestamp())
        RETURNING ticket_price`, [id,count]);
      if (!event.rowCount) throw new HttpError(409,'Booking closed or insufficient seats available.');
      const result = await client.query(`INSERT INTO bookings(user_id,event_id,tickets,ticket_price)
        VALUES($1,$2,$3,$4) RETURNING id, tickets, ticket_price AS "ticketPrice", total_price AS "totalPrice",
        booked_at AS "bookedAt", status`,[res.locals.userId,id,count,event.rows[0].ticket_price]);
      return result.rows[0];
    });
    res.status(201).json(booking);
  };
}

export function bookingRouter(db: Pool) {
  const router = Router();
  router.get('/me', async (_req,res) => {
    const result = await db.query(`SELECT b.id,b.event_id AS "eventId",e.name,e.venue,e.starts_at AS "startsAt",
      b.tickets,b.ticket_price AS "ticketPrice",b.total_price AS "totalPrice",b.booked_at AS "bookedAt",b.status
      FROM bookings b JOIN events e ON e.id=b.event_id
      WHERE b.user_id=$1 ORDER BY b.booked_at DESC,b.id`,[res.locals.userId]);
    res.json(result.rows);
  });
  return router;
}
