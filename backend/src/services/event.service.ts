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

export interface UpdateEventInput {
  code?: string;
  name?: string;
  venue?: string;
  category?: string;
  date?: string;
  price?: number;
  seatsAvailable?: number;
}

// Update an event, changing only the fields given.
// A new code must still be unique — changing it to another
// event's code is rejected with 400.
export async function updateEvent(id: number, input: UpdateEventInput) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new Error('Event not found');
  }

  if (input.code && input.code !== existing.code) {
    const clash = await prisma.event.findUnique({
      where: { code: input.code },
    });
    if (clash) {
      throw new Error('Event code already exists');
    }
  }

  return prisma.event.update({
    where: { id },
    data: {
      code: input.code,
      name: input.name,
      venue: input.venue,
      category: input.category,
      date: input.date ? new Date(input.date) : undefined,
      price: input.price,
      seatsAvailable: input.seatsAvailable,
    },
  });
}

// Add seats to an event. Returns the updated event.
export async function addSeats(id: number, seats: number) {
  if (!Number.isInteger(seats) || seats < 1) {
    throw new Error('Seats must be a whole number of at least 1');
  }

  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new Error('Event not found');
  }

  return prisma.event.update({
    where: { id },
    data: { seatsAvailable: existing.seatsAvailable + seats },
  });
}

// Delete an event. Returns the deleted event.
export async function deleteEvent(id: number) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new Error('Event not found');
  }
  return prisma.event.delete({ where: { id } });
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
