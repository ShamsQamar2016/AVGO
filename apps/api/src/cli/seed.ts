/**
 * Adds the demo data:  npm run db:seed  (or  npm run db:seed -- --reset  to wipe everything first).
 * Refused in production unless --allow-production is passed; --reset is never allowed there.
 */
import { createDatabase } from '../db';
import { runMigrations } from '../db/migrate';
import { seedDemo, wipeAllData } from '../db/seed';

const reset = process.argv.includes('--reset');
if (process.env.NODE_ENV === 'production' && (reset || !process.argv.includes('--allow-production'))) {
  console.error('Refusing to seed demo data in production (pass --allow-production to add it; --reset is never allowed).');
  process.exit(1);
}

const database = createDatabase(process.env.DATABASE_URL ?? 'postgresql://garago:garago@localhost:5432/garago', 2);
(async () => {
  await runMigrations(database.db);
  if (reset) {
    await wipeAllData(database.db);
    console.log('All data removed.');
  }
  const summary = await seedDemo(database.db);
  console.log(summary ? `Demo data added: ${JSON.stringify(summary)}` : 'Demo data is already there (use --reset to start over).');
})()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => database.close());
