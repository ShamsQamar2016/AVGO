/** Applies database migrations:  npm run db:migrate */
import { createDatabase } from '../db';
import { runMigrations } from '../db/migrate';

const database = createDatabase(process.env.DATABASE_URL ?? 'postgresql://garago:garago@localhost:5432/garago', 1);
runMigrations(database.db)
  .then(() => console.log('Migrations applied'))
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => database.close());
