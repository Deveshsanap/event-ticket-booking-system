import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Each test file gets a fresh module registry so Prisma clients
    // do not share state between files.
    isolate: true,
  },
});
