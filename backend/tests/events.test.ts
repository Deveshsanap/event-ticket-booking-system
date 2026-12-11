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

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    // Three events that differ on every search dimension:
    // name, venue, category, date and price.
    await prisma.event.createMany({
      data: [
        {
          code: 'ROCK-001',
          name: 'Rock Night',
          venue: 'Hall A',
          category: 'concert',
          date: new Date(futureDate(10)),
          price: 500,
          seatsAvailable: 100,
        },
        {
          code: 'JAZZ-002',
          name: 'Jazz Evening',
          venue: 'Hall B',
          category: 'concert',
          date: new Date(futureDate(20)),
          price: 1500,
          seatsAvailable: 80,
        },
        {
          code: 'TECH-003',
          name: 'Tech Conference',
          venue: 'Hall A',
          category: 'conference',
          date: new Date(futureDate(30)),
          price: 2500,
          seatsAvailable: 200,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('searching by name returns only the matching events', async () => {
    const res = await request(app).get('/api/events/search?name=Rock');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].code).toBe('ROCK-001');
  });

  it('searching by venue returns only those at that venue', async () => {
    const res = await request(app).get('/api/events/search?venue=Hall A');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    const codes = res.body.map((e: { code: string }) => e.code);
    expect(codes).toContain('ROCK-001');
    expect(codes).toContain('TECH-003');
  });

  it('searching by category returns only that category', async () => {
    const res = await request(app).get(
      '/api/events/search?category=concert',
    );
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    const codes = res.body.map((e: { code: string }) => e.code);
    expect(codes).toContain('ROCK-001');
    expect(codes).toContain('JAZZ-002');
  });

  it('searching by date range returns only events inside the range', async () => {
    const res = await request(app).get(
      `/api/events/search?from=${encodeURIComponent(futureDate(15))}&to=${encodeURIComponent(futureDate(25))}`,
    );
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].code).toBe('JAZZ-002');
  });

  it('searching by price range returns only events inside the range', async () => {
    const res = await request(app).get(
      '/api/events/search?minPrice=1000&maxPrice=2000',
    );
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].code).toBe('JAZZ-002');
  });

  it('a search with no matches returns an empty list', async () => {
    const res = await request(app).get('/api/events/search?name=NoSuchThing');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('PUT and DELETE /api/events/:id', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function createEvent(code: string) {
    return prisma.event.create({
      data: {
        code,
        name: 'Rock Night',
        venue: 'Hall A',
        category: 'concert',
        date: new Date(futureDate(7)),
        price: 500,
        seatsAvailable: 100,
      },
    });
  }

  it('an admin updates an event and gets 200 with the updated fields', async () => {
    const { token } = await makeUser('ADMIN');
    const event = await createEvent('ROCK-001');

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Rock Night 2', price: 999 });

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(event.id);
    expect(res.body.code).toBe('ROCK-001');
    expect(res.body.name).toBe('Rock Night 2');
    expect(res.body.price).toBe(999);
    // Fields not sent stay as they were.
    expect(res.body.venue).toBe('Hall A');
  });

  it('a non-admin gets 403 when updating an event', async () => {
    const { token } = await makeUser('USER');
    const event = await createEvent('ROCK-001');

    const res = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Rock Night 2' });

    expect(res.status).toBe(403);
  });

  it('updating the code to another event’s code gets 400', async () => {
    const { token } = await makeUser('ADMIN');
    const first = await createEvent('ROCK-001');
    await createEvent('JAZZ-002');

    const res = await request(app)
      .put(`/api/events/${first.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'JAZZ-002' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already|duplicate|exists/i);
  });

  it('updating an unknown event gets 404', async () => {
    const { token } = await makeUser('ADMIN');

    const res = await request(app)
      .put('/api/events/999999')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Rock Night 2' });

    expect(res.status).toBe(404);
  });

  it('an admin deletes an event and gets 200', async () => {
    const { token } = await makeUser('ADMIN');
    const event = await createEvent('ROCK-001');

    const res = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(event.id);

    const list = await request(app).get('/api/events');
    expect(list.body).toHaveLength(0);
  });

  it('a non-admin gets 403 when deleting an event', async () => {
    const { token } = await makeUser('USER');
    const event = await createEvent('ROCK-001');

    const res = await request(app)
      .delete(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });

  it('deleting an unknown event gets 404', async () => {
    const { token } = await makeUser('ADMIN');

    const res = await request(app)
      .delete('/api/events/999999')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function createEvent() {
    return prisma.event.create({
      data: {
        code: 'ROCK-001',
        name: 'Rock Night',
        venue: 'Hall A',
        category: 'concert',
        date: new Date(futureDate(7)),
        price: 500,
        seatsAvailable: 10,
      },
    });
  }

  it('an admin adds 5 seats and gets 200 with the seats increased by 5', async () => {
    const { token } = await makeUser('ADMIN');
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 5 });

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(event.id);
    expect(res.body.seatsAvailable).toBe(15);
  });

  it('a non-admin gets 403 when adding seats', async () => {
    const { token } = await makeUser('USER');
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 5 });

    expect(res.status).toBe(403);
  });

  it('no token gets 401 when adding seats', async () => {
    const event = await createEvent();

    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 5 });

    expect(res.status).toBe(401);
  });

  it('adding seats to an unknown event gets 404', async () => {
    const { token } = await makeUser('ADMIN');

    const res = await request(app)
      .post('/api/events/999999/add-seats')
      .set('Authorization', `Bearer ${token}`)
      .send({ seats: 5 });

    expect(res.status).toBe(404);
  });

  it('adding 0, negative, or fractional seats gets 400', async () => {
    const { token } = await makeUser('ADMIN');
    const event = await createEvent();

    for (const seats of [0, -5, 2.5]) {
      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${token}`)
        .send({ seats });
      expect(res.status).toBe(400);
    }

    const updated = await prisma.event.findUnique({ where: { id: event.id } });
    expect(updated?.seatsAvailable).toBe(10);
  });
});
