/** Rebuilds the search text of all listings and businesses:  npm run db:reindex */
import { createDatabase } from '../db';
import { reindexSearch } from '../db/reindex';

const database = createDatabase(process.env.DATABASE_URL ?? 'postgresql://garago:garago@localhost:5432/garago', 2);
reindexSearch(database.db)
  .then((result) => console.log('Search text rebuilt:', result))
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => database.close());
