import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Each test file gets a fresh module registry so Prisma clients
    // do not share state between files.
    isolate: true,
    // All test files share one SQLite test database file, so they
    // must run one at a time — otherwise one file's beforeEach
    // deleteMany() wipes another file's users mid-test and its
    // tokens stop working (401). Serial runs, not parallel files.
    pool: 'forks',
    poolOptions: {
      forks: { singleFork: true },
    },
  },
});
