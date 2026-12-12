import { createHash, randomBytes } from 'node:crypto';
import { verify } from '@node-rs/argon2';
import type { Express } from 'express';
import type { Pool } from 'pg';

export function tokenHash(token: string) {
  return createHash('sha256').update(token).digest();
}

export function registerLogin(app: Express, db: Pool) {
  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body ?? {};
    const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!address || address.includes('\0') || typeof password !== 'string') {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const { rows } = await db.query('SELECT id, password_hash FROM users WHERE email = $1', [address]);
    const user = rows[0];
    if (!user || !await verify(user.password_hash, password)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = randomBytes(32).toString('base64url');
    await db.query('INSERT INTO sessions (token_hash, user_id) VALUES ($1, $2)', [tokenHash(token), user.id]);
    res.set('Cache-Control', 'no-store').json({ token });
  });
}
