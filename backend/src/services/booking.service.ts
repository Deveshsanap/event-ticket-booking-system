import { prisma } from '../prisma';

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
