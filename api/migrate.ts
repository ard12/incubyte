import { databaseUrl, migrate } from './database.ts';

await migrate(databaseUrl());
