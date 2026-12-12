import express from 'express';
import { hash } from '@node-rs/argon2';
import type { Pool } from 'pg';
import { registerLogin, requireSession } from './auth.ts';

export function createApp(db: Pool) {
  const app = express();
  app.use(express.json());
  registerLogin(app, db);
  app.get('/api/events', requireSession(db), async (_req, res) => {
    const { rows } = await db.query(`
      SELECT id, code, name, venue, category, starts_at AS "startsAt",
             ticket_price AS "ticketPrice", seats_available AS "seatsAvailable"
      FROM events
      WHERE starts_at > CURRENT_TIMESTAMP
      ORDER BY starts_at, code
    `);
    res.set('Cache-Control', 'no-store').json(rows);
  });
  app.post('/api/auth/register', async (req, res) => {
    const { email, password } = req.body ?? {};
    const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (address.length > 254 || !/^[^\s@\x00]+@[^\s@\x00]+\.[^\s@\x00]+$/u.test(address)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Use at least 8 characters for your password.' });
      return;
    }
    const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const { rows } = await db.query(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, role`,
      [address, passwordHash],
    );
    if (rows.length === 0) {
      res.status(409).json({ error: 'An account already exists for this email.' });
      return;
    }
    res.status(201).json(rows[0]);
  });
  return app;
}
