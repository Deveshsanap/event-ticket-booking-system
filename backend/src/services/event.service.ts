import { prisma } from '../prisma';

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  date: string;
  price: number;
  seatsAvailable: number;
}

// Create an event.
// The brief: no two events may share an event code.
export async function createEvent(input: CreateEventInput) {
  const existing = await prisma.event.findUnique({
    where: { code: input.code },
  });
  if (existing) {
    throw new Error('Event code already exists');
  }

  return prisma.event.create({
    data: {
      code: input.code,
      name: input.name,
      venue: input.venue,
      category: input.category,
      date: new Date(input.date),
      price: input.price,
      seatsAvailable: input.seatsAvailable,
    },
  });
}

// List events, soonest first.
export async function listEvents() {
  return prisma.event.findMany({
    orderBy: { date: 'asc' },
  });
}
