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

describe('GET /api/bookings/me and POST /api/bookings/:id/cancel', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function makeUserWithEmail(email: string) {
    const user = await prisma.user.create({
      data: {
        name: email,
        email,
        password: 'hashed-password',
        role: 'USER',
      },
    });
    return { user, token: signToken(user.id) };
  }

  async function bookViaApi(
    token: string,
    eventId: number,
    tickets = 2,
  ) {
    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets });
    expect(res.status).toBe(201);
    return res.body as { id: number };
  }

  it('GET /api/bookings/me returns only my own bookings, newest first, with the event attached', async () => {
    const alice = await makeUserWithEmail('alice@test.com');
    const bob = await makeUserWithEmail('bob@test.com');
    const event1 = await createEvent({ code: 'ROCK-001' });
    const event2 = await createEvent({ code: 'JAZZ-002' });

    // Booked at fixed times so "newest first" is deterministic.
    await prisma.booking.create({
      data: {
        userId: alice.user.id,
        eventId: event1.id,
        tickets: 2,
        totalPrice: 1000,
        status: 'CONFIRMED',
        bookedAt: daysFromNow(-2),
      },
    });
    const newer = await prisma.booking.create({
      data: {
        userId: alice.user.id,
        eventId: event2.id,
        tickets: 1,
        totalPrice: 500,
        status: 'CONFIRMED',
        bookedAt: daysFromNow(-1),
      },
    });
    await prisma.booking.create({
      data: {
        userId: bob.user.id,
        eventId: event1.id,
        tickets: 3,
        totalPrice: 1500,
        status: 'CONFIRMED',
        bookedAt: daysFromNow(0),
      },
    });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    // Newest first.
    expect(res.body[0].id).toBe(newer.id);
    // Every booking carries its event, and none are Bob's.
    expect(res.body[0].event.code).toBe('JAZZ-002');
    expect(res.body[1].event.code).toBe('ROCK-001');
    expect(res.body.every((b: { userId: number }) => b.userId === alice.user.id)).toBe(true);
  });

  it('GET /api/bookings/me without a token returns 401', async () => {
    const res = await request(app).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });

  it('cancelling my own booking returns 200, status becomes cancelled, seats are given back', async () => {
    const alice = await makeUserWithEmail('alice@test.com');
    const event = await createEvent();
    const booking = await bookViaApi(alice.token, event.id, 2);

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(booking.id);
    expect(res.body.status).toBe('CANCELLED');

    const updated = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updated?.seatsAvailable).toBe(10);
  });

  it('cancelling someone else’s booking returns 403', async () => {
    const alice = await makeUserWithEmail('alice@test.com');
    const bob = await makeUserWithEmail('bob@test.com');
    const event = await createEvent();
    const booking = await bookViaApi(alice.token, event.id, 2);

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${bob.token}`);

    expect(res.status).toBe(403);

    const kept = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(kept?.status).toBe('CONFIRMED');
    const updated = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updated?.seatsAvailable).toBe(8);
  });

  it('cancelling the same booking twice returns 400', async () => {
    const alice = await makeUserWithEmail('alice@test.com');
    const event = await createEvent();
    const booking = await bookViaApi(alice.token, event.id, 2);

    const first = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(second.status).toBe(400);
    expect(second.body.error).toMatch(/already|cancelled/i);

    // Seats are returned once, not twice.
    const updated = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updated?.seatsAvailable).toBe(10);
  });

  it('cancelling a booking for an event that already started returns 400', async () => {
    const alice = await makeUserWithEmail('alice@test.com');
    const event = await createEvent({ date: daysFromNow(-1), seatsAvailable: 8 });
    const booking = await prisma.booking.create({
      data: {
        userId: alice.user.id,
        eventId: event.id,
        tickets: 2,
        totalPrice: 1000,
        status: 'CONFIRMED',
      },
    });

    const res = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/started|past/i);

    const kept = await prisma.booking.findUnique({ where: { id: booking.id } });
    expect(kept?.status).toBe('CONFIRMED');
    const updated = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updated?.seatsAvailable).toBe(8);
  });

  it('cancelling an unknown booking returns 404', async () => {
    const alice = await makeUserWithEmail('alice@test.com');

    const res = await request(app)
      .post('/api/bookings/999999/cancel')
      .set('Authorization', `Bearer ${alice.token}`);

    expect(res.status).toBe(404);
  });

  it('cancelling without a token returns 401', async () => {
    const alice = await makeUserWithEmail('alice@test.com');
    const event = await createEvent();
    const booking = await bookViaApi(alice.token, event.id, 2);

    const res = await request(app).post(`/api/bookings/${booking.id}/cancel`);

    expect(res.status).toBe(401);
  });
});
