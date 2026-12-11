import { Router } from 'express';
import {
  addSeats,
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent,
} from '../services/event.service';
import { authenticate, requireAdmin } from '../middleware/auth';
import { bookTicket } from '../services/booking.service';

const router = Router();

// POST /api/events — admin only
// 201 + the created event on success
// 400 when fields are missing or the event code already exists
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { code, name, venue, category, date, price, seatsAvailable } =
      req.body as {
        code?: string;
        name?: string;
        venue?: string;
        category?: string;
        date?: string;
        price?: number;
        seatsAvailable?: number;
      };

    if (
      !code ||
      !name ||
      !venue ||
      !category ||
      !date ||
      price === undefined ||
      seatsAvailable === undefined
    ) {
      return res.status(400).json({ error: 'All event fields are required' });
    }

    const event = await createEvent({
      code,
      name,
      venue,
      category,
      date,
      price,
      seatsAvailable,
    });
    return res.status(201).json(event);
  } catch (err) {
    if (err instanceof Error && err.message === 'Event code already exists') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

// GET /api/events/search — public
// Query params: name, venue, category, from, to, minPrice, maxPrice.
// Defined before any /:id route so "search" is never read as an id.
router.get('/search', async (req, res) => {
  const { name, venue, category, from, to, minPrice, maxPrice } = req.query;

  const min = typeof minPrice === 'string' ? Number(minPrice) : undefined;
  const max = typeof maxPrice === 'string' ? Number(maxPrice) : undefined;

  const events = await searchEvents({
    name: typeof name === 'string' ? name : undefined,
    venue: typeof venue === 'string' ? venue : undefined,
    category: typeof category === 'string' ? category : undefined,
    from: typeof from === 'string' ? from : undefined,
    to: typeof to === 'string' ? to : undefined,
    minPrice: min !== undefined && !Number.isNaN(min) ? min : undefined,
    maxPrice: max !== undefined && !Number.isNaN(max) ? max : undefined,
  });
  return res.json(events);
});

// GET /api/events — public, lists events soonest first
router.get('/', async (_req, res) => {
  const events = await listEvents();
  return res.json(events);
});

// PUT /api/events/:id — admin only, updates only the fields given
// 200 + the updated event, 400 for a duplicate code, 404 if not found
router.put('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const event = await updateEvent(id, req.body as {
      code?: string;
      name?: string;
      venue?: string;
      category?: string;
      date?: string;
      price?: number;
      seatsAvailable?: number;
    });
    return res.json(event);
  } catch (err) {
    if (err instanceof Error && err.message === 'Event not found') {
      return res.status(404).json({ error: err.message });
    }
    if (err instanceof Error && err.message === 'Event code already exists') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

// DELETE /api/events/:id — admin only
// 200 + the deleted event, 404 if not found
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const event = await deleteEvent(id);
    return res.json(event);
  } catch (err) {
    if (err instanceof Error && err.message === 'Event not found') {
      return res.status(404).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

// POST /api/events/:id/book — any logged-in user
// 201 + the booking, 400 for invalid tickets / too few seats / a
// started event, 404 if the event does not exist, 401 with no token
router.post('/:id/book', authenticate, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(404).json({ error: 'Event not found' });
    }
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { tickets } = req.body as { tickets?: number };
    if (tickets === undefined) {
      return res.status(400).json({ error: 'Tickets are required' });
    }

    const booking = await bookTicket(req.user.id, id, tickets);
    return res.status(201).json(booking);
  } catch (err) {
    if (err instanceof Error && err.message === 'Event not found') {
      return res.status(404).json({ error: err.message });
    }
    if (
      err instanceof Error &&
      (err.message.startsWith('Tickets must be') ||
        err.message === 'Not enough seats available' ||
        err.message === 'Event has already started')
    ) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

// POST /api/events/:id/add-seats — admin only
// 200 + the updated event, 400 for invalid seats, 404 if not found
router.post('/:id/add-seats', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (Number.isNaN(id)) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const { seats } = req.body as { seats?: number };
    if (seats === undefined) {
      return res.status(400).json({ error: 'Seats are required' });
    }

    const event = await addSeats(id, seats);
    return res.json(event);
  } catch (err) {
    if (err instanceof Error && err.message === 'Event not found') {
      return res.status(404).json({ error: err.message });
    }
    if (err instanceof Error && err.message.startsWith('Seats must be')) {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;
