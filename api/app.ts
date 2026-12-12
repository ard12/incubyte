import express from 'express';
import type { Pool } from 'pg';

export function createApp(_db: Pool) {
  const app = express();
  app.use(express.json());
  return app;
}
