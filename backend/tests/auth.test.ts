import 'dotenv/config';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/prisma';

describe('POST /api/auth/register', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('registers a new user and returns 201 with a token', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Devesh Sanap',
        email: 'devesh@test.com',
        password: 'password123',
      });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe('devesh@test.com');
    expect(res.body.user.name).toBe('Devesh Sanap');
    // Never leak the password hash in the response.
    expect(res.body.user.password).toBeUndefined();
  });

  it('returns 400 when registering with the same email again', async () => {
    const user = {
      name: 'Devesh Sanap',
      email: 'devesh@test.com',
      password: 'password123',
    };

    const first = await request(app).post('/api/auth/register').send(user);
    expect(first.status).toBe(201);

    const second = await request(app).post('/api/auth/register').send(user);
    expect(second.status).toBe(400);
    expect(second.body.error).toMatch(/already/i);
  });
});
