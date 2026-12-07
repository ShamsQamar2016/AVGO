import { rm } from 'node:fs/promises';
import path from 'node:path';
import { createDatabase } from '../src/db';
import { runMigrations } from '../src/db/migrate';

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://garago:garago@localhost:5432/garago_test';
const UPLOAD_DIR = path.resolve(import.meta.dirname, '../.test-uploads');

/** Recreates the test database schema from the migrations once per test run. */
export default async function setup() {
  const dbName = new URL(TEST_DATABASE_URL).pathname.slice(1);
  // Guard against wiping a real database by mistake.
  if (!dbName.endsWith('_test')) throw new Error(`Refusing to reset "${dbName}": test database names must end with _test`);

  const database = createDatabase(TEST_DATABASE_URL, 1);
  try {
    await database.pool.query('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;');
    await runMigrations(database.db);
  } finally {
    await database.close();
  }
  await rm(UPLOAD_DIR, { recursive: true, force: true });

  return async () => {
    await rm(UPLOAD_DIR, { recursive: true, force: true });
  };
}
