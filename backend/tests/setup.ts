// Test setup: pin the test database, no matter how the tests are run.
// Without this, a plain `npm test` falls back to the DATABASE_URL in
// .env (the dev database) and test runs wipe/seed the demo data in
// dev.db. Tests must always use test.db.
process.env.DATABASE_URL = 'file:./test.db';
