import 'dotenv/config';
import request from 'supertest';
import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import app from '../src/app';
import { prisma } from '../src/prisma';
import { signToken } from '../src/utils/jwt';

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function makeUser() {
  const user = await prisma.user.create({
    data: {
      name: 'Normal User',
      email: 'user@test.com',
      password: 'hashed-password',
      role: 'USER',
    },
  });
  return { user, token: signToken(user.id) };
}

async function createEvent(overrides: Record<string, unknown> = {}) {
  return prisma.event.create({
    data: {
      code: 'ROCK-001',
      name: 'Rock Night',
      venue: 'Hall A',
      category: 'concert',
      date: daysFromNow(7),
      price: 500,
      seatsAvailable: 10,
      ...overrides,
    } as never,
  });
}

describe('POST /api/events/:id/book', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('booking 2 tickets returns 201, total price is price x 2, seats decrease by 2', async () => {
    const { user, token } = await makeUser();
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.tickets).toBe(2);
    expect(res.body.totalPrice).toBe(1000);
    expect(res.body.status).toBe('CONFIRMED');
    expect(res.body.eventId).toBe(event.id);
    expect(res.body.userId).toBe(user.id);

    const updated = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updated?.seatsAvailable).toBe(8);
  });

  it('booking more tickets than available returns 400 and seats stay unchanged', async () => {
    const { token } = await makeUser();
    const event = await createEvent({ seatsAvailable: 5 });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 6 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/seat|available/i);

    const updated = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updated?.seatsAvailable).toBe(5);
  });

  it('booking 0 tickets returns 400', async () => {
    const { token } = await makeUser();
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 0 });

    expect(res.status).toBe(400);
  });

  it('booking a fractional number of tickets returns 400', async () => {
    const { token } = await makeUser();
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2.5 });

    expect(res.status).toBe(400);
  });

  it('booking an event that already started returns 400', async () => {
    const { token } = await makeUser();
    const event = await createEvent({ date: daysFromNow(-1) });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/started|past/i);
  });

  it('booking an unknown event returns 404', async () => {
    const { token } = await makeUser();

    const res = await request(app)
      .post('/api/events/999999/book')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: 2 });

    expect(res.status).toBe(404);
  });

  it('booking without a token returns 401', async () => {
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 2 });

    expect(res.status).toBe(401);
  });
});
