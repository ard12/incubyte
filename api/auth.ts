import { createHash, randomBytes } from 'node:crypto';
import { verify } from '@node-rs/argon2';
import type { Express, RequestHandler } from 'express';
import type { Pool } from 'pg';

function tokenHash(token: string) {
  return createHash('sha256').update(token).digest();
}

export function requireSession(db: Pool): RequestHandler {
  return async (req, res, next) => {
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(req.get('Authorization') ?? '')?.[1];
    if (token) {
      const { rows } = await db.query(
        'SELECT user_id, role FROM sessions JOIN users ON users.id = sessions.user_id WHERE token_hash = $1 AND expires_at > now()',
        [tokenHash(token)],
      );
      if (rows.length) {
        res.locals.userId = rows[0].user_id;
        res.locals.role = rows[0].role;
        res.set('Cache-Control', 'no-store');
        next();
        return;
      }
    }
    res.set('WWW-Authenticate', 'Bearer').status(401).json({ error: 'Please log in.' });
  };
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
