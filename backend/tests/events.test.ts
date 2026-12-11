import 'dotenv/config';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/prisma';
import { signToken } from '../src/utils/jwt';

function futureDate(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();
}

function eventPayload(code: string, overrides: Record<string, unknown> = {}) {
  return {
    code,
    name: 'Rock Night',
    venue: 'Bal Gandharva Hall',
    category: 'concert',
    date: futureDate(7),
    price: 499,
    seatsAvailable: 100,
    ...overrides,
  };
}

async function makeUser(role: 'USER' | 'ADMIN') {
  const user = await prisma.user.create({
    data: {
      name: role === 'ADMIN' ? 'Admin User' : 'Normal User',
      email: role === 'ADMIN' ? 'admin@test.com' : 'user@test.com',
      password: 'hashed-password',
      role,
    },
  });
  return { user, token: signToken(user.id) };
}

describe('events', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('an admin creates an event and gets 201 with the event back', async () => {
    const { token } = await makeUser('ADMIN');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(eventPayload('CONCERT-001'));

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.code).toBe('CONCERT-001');
    expect(res.body.name).toBe('Rock Night');
    expect(res.body.venue).toBe('Bal Gandharva Hall');
    expect(res.body.category).toBe('concert');
    expect(res.body.price).toBe(499);
    expect(res.body.seatsAvailable).toBe(100);
  });

  it('a non-admin gets 403 when creating an event', async () => {
    const { token } = await makeUser('USER');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(eventPayload('CONCERT-001'));

    expect(res.status).toBe(403);
  });

  it('no token gets 401 when creating an event', async () => {
    const res = await request(app)
      .post('/api/events')
      .send(eventPayload('CONCERT-001'));

    expect(res.status).toBe(401);
  });

  it('creating a second event with the same code gets 400', async () => {
    const { token } = await makeUser('ADMIN');

    const first = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(eventPayload('CONCERT-001'));
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(eventPayload('CONCERT-001', { name: 'Another Night' }));
    expect(second.status).toBe(400);
    expect(second.body.error).toMatch(/already|duplicate|exists/i);
  });

  it('GET /api/events lists the events that were created', async () => {
    const { token } = await makeUser('ADMIN');

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(eventPayload('CONCERT-001'));
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(
        eventPayload('CONF-002', {
          name: 'Tech Conf',
          category: 'conference',
          price: 999,
        }),
      );

    const res = await request(app).get('/api/events');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(2);
    const codes = res.body.map((e: { code: string }) => e.code);
    expect(codes).toContain('CONCERT-001');
    expect(codes).toContain('CONF-002');
  });
});
