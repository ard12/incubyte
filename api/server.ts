import { Pool } from 'pg';
import { createApp } from './app.ts';
import { databaseUrl } from './database.ts';

const db = new Pool({ connectionString: databaseUrl() });
createApp(db).listen(3000, '127.0.0.1', () => {
  console.log('API listening at http://127.0.0.1:3000');
});
