import { Router } from 'express';
import { cancelBooking, getMyBookings } from '../services/booking.service';
import { authenticate } from '../middleware/auth';

const router = Router();

// GET /api/bookings/me — my bookings, newest first, with the event
router.get('/me', authenticate, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const bookings = await getMyBookings(req.user.id);
  return res.json(bookings);
});

// POST /api/bookings/:id/cancel — only my own booking, only before
// the event starts, and only once
// 200 + the cancelled booking, 403 for someone else's, 400 for a
// double cancel or a started event, 404 if not found
router.post('/:id/cancel', authenticate, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const booking = await cancelBooking(req.user.id, id);
    return res.json(booking);
  } catch (err) {
    if (err instanceof Error && err.message === 'Booking not found') {
      return res.status(404).json({ error: err.message });
    }
    if (err instanceof Error && err.message === 'Not your booking') {
      return res.status(403).json({ error: err.message });
    }
    if (
      err instanceof Error &&
      (err.message === 'Booking already cancelled' ||
        err.message === 'Event has already started')
    ) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;
