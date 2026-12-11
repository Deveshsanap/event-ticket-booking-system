import { prisma } from '../prisma';

// My bookings: only this user's, newest first, each with its event.
export async function getMyBookings(userId: number) {
  return prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { bookedAt: 'desc' },
  });
}

// Cancel a booking, returning its seats to the event.
// Everything runs inside ONE transaction, so the booking is
// marked cancelled and its seats are returned together or
// not at all — a double cancel can never return seats twice.
// Rules (from the brief):
// - only the user who made the booking can cancel it
// - only before the event starts
// - a booking cannot be cancelled twice
export async function cancelBooking(userId: number, bookingId: number) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });
    if (!booking) {
      throw new Error('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new Error('Not your booking');
    }

    if (booking.status === 'CANCELLED') {
      throw new Error('Booking already cancelled');
    }

    if (booking.event.date <= new Date()) {
      throw new Error('Event has already started');
    }

    const cancelled = await tx.booking.update({
      where: { id: bookingId },
      data: { status: 'CANCELLED' },
      include: { event: true },
    });

    await tx.event.update({
      where: { id: booking.eventId },
      data: {
        seatsAvailable: booking.event.seatsAvailable + booking.tickets,
      },
    });

    return cancelled;
  });
}

// Book tickets for an event.
// Everything runs inside ONE transaction, so the booking record
// and the seat decrease happen together or not at all — a failed
// booking can never leave seats decreased, and a crash mid-way
// can never leave a booking without its seats taken.
// Rules (from the brief):
// - tickets must be a whole number, at least 1
// - tickets must not exceed seats available
// - an event that already started cannot be booked
// - total price is the ticket price at booking time x tickets
export async function bookTicket(
  userId: number,
  eventId: number,
  tickets: number,
) {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw new Error('Tickets must be a whole number of at least 1');
  }

  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new Error('Event not found');
    }

    if (event.date <= new Date()) {
      throw new Error('Event has already started');
    }

    if (tickets > event.seatsAvailable) {
      throw new Error('Not enough seats available');
    }

    const booking = await tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice: event.price * tickets,
        status: 'CONFIRMED',
      },
    });

    await tx.event.update({
      where: { id: eventId },
      data: { seatsAvailable: event.seatsAvailable - tickets },
    });

    return booking;
  });
}
