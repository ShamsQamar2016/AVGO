import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts', 'src/cli/migrate.ts', 'src/cli/seed.ts', 'src/cli/reindex.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  splitting: true,
  // The shared workspace package is TypeScript source, so it is bundled; npm deps stay external.
  noExternal: ['@garago/shared'],
});
