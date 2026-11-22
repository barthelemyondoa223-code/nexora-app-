import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../shared/schema.js';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not available in this Replit environment.');
}

export const pool = new Pool({ connectionString, max: 10 });
export const db = drizzle(pool, { schema });
