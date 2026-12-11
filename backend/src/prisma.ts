import { PrismaClient } from '@prisma/client';

// One shared Prisma client for the whole app.
// It reads DATABASE_URL from .env (SQLite file database).
export const prisma = new PrismaClient();
