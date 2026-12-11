import { Prisma } from '@prisma/client';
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

export interface SearchEventsFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

// Search events: only the filters the caller passed are applied,
// so a search with no filters is the same as listing all events.
// Name and venue match on part of the text; category matches
// exactly; date and price are inclusive ranges.
export async function searchEvents(filters: SearchEventsFilters) {
  const where: Prisma.EventWhereInput = {};

  if (filters.name) {
    where.name = { contains: filters.name };
  }
  if (filters.venue) {
    where.venue = { contains: filters.venue };
  }
  if (filters.category) {
    where.category = filters.category;
  }

  if (filters.from || filters.to) {
    where.date = {};
    if (filters.from) {
      where.date.gte = new Date(filters.from);
    }
    if (filters.to) {
      where.date.lte = new Date(filters.to);
    }
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.price = {};
    if (filters.minPrice !== undefined) {
      where.price.gte = filters.minPrice;
    }
    if (filters.maxPrice !== undefined) {
      where.price.lte = filters.maxPrice;
    }
  }

  return prisma.event.findMany({
    where,
    orderBy: { date: 'asc' },
  });
}
