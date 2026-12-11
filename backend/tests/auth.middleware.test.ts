import 'dotenv/config';
import express from 'express';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { prisma } from '../src/prisma';
import { signToken } from '../src/utils/jwt';
import { authenticate, requireAdmin } from '../src/middleware/auth';

// A small test-only Express app with a dummy protected route
// and a dummy admin-only route — no real events needed yet.
function makeTestApp() {
  const app = express();
  app.use(express.json());

  app.get('/protected', authenticate, (req, res) => {
    res.json({ ok: true, user: req.user });
  });

  app.get('/admin', authenticate, requireAdmin, (req, res) => {
    res.json({ ok: true, user: req.user });
  });

  return app;
}

async function makeUser(role: 'USER' | 'ADMIN') {
  const user = await prisma.user.create({
    data: {
      name: role === 'ADMIN' ? 'Admin User' : 'Normal User',
      email: role === 'ADMIN' ? 'admin@test.com' : 'user@test.com',
      // Password is never checked by the middleware, only the token is.
      password: 'hashed-password',
      role,
    },
  });
  return { user, token: signToken(user.id) };
}

describe('auth middleware', () => {
  const app = makeTestApp();

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns 401 with no token', async () => {
    const res = await request(app).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/token|unauthori/i);
  });

  it('returns 401 with an invalid token', async () => {
    const res = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer this.is.not.a.valid.token');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid/i);
  });

  it('lets a valid token through with the user attached', async () => {
    const { user, token } = await makeUser('USER');

    const res = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.user.id).toBe(user.id);
    expect(res.body.user.email).toBe(user.email);
    expect(res.body.user.role).toBe('USER');
  });

  it('returns 403 for a non-admin user on an admin-only route', async () => {
    const { token } = await makeUser('USER');

    const res = await request(app)
      .get('/admin')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/admin|forbidden/i);
  });
});
