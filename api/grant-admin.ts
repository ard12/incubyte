import { Pool } from 'pg';
import { databaseUrl } from './database.ts';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error('Usage: npm run admin:grant -- registered-email');
const db = new Pool({ connectionString: databaseUrl() });
try {
  const result = await db.query("UPDATE users SET role = 'admin' WHERE email = $1", [email]);
  if (!result.rowCount) throw new Error('Register this account before granting access.');
  console.log('Administrator access granted.');
} finally {
  await db.end();
}
