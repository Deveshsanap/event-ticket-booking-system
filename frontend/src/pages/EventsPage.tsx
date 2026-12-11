import { useCallback, useEffect, useState } from 'react';
import { get, post } from '../api';

export interface Event {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  date: string;
  price: number;
  seatsAvailable: number;
}

interface Filters {
  name: string;
  venue: string;
  category: string;
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
}

const emptyFilters: Filters = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};

export default function EventsPage({ userName }: { userName: string }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [tickets, setTickets] = useState<Record<number, number>>({});
  const [bookingId, setBookingId] = useState<number | null>(null);

  // Load events: plain list when no filter is set, search when any is.
  const fetchEvents = useCallback(async (f: Filters) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (f.name) params.set('name', f.name);
      if (f.venue) params.set('venue', f.venue);
      if (f.category) params.set('category', f.category);
      // Date inputs give a calendar day: from the start of the first
      // day, to the end of the last day, so events on the "to" day
      // itself are still included.
      if (f.from) params.set('from', `${f.from}T00:00:00.000Z`);
      if (f.to) params.set('to', `${f.to}T23:59:59.999Z`);
      if (f.minPrice) params.set('minPrice', f.minPrice);
      if (f.maxPrice) params.set('maxPrice', f.maxPrice);

      const query = params.toString();
      const data = await get<Event[]>(
        query ? `/events/search?${query}` : '/events',
      );
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents(emptyFilters);
  }, [fetchEvents]);

  function handleSearch() {
    setSuccess('');
    fetchEvents(filters);
  }

  function handleClear() {
    setFilters(emptyFilters);
    setSuccess('');
    fetchEvents(emptyFilters);
  }

  async function handleBook(event: Event) {
    const count = tickets[event.id] ?? 1;
    setError('');
    setSuccess('');
    setBookingId(event.id);
    try {
      const booking = await post<{ tickets: number; totalPrice: number }>(
        `/events/${event.id}/book`,
        { tickets: count },
      );
      setSuccess(
        `Booked ${booking.tickets} ticket(s) for ${event.name} — ₹${booking.totalPrice}.`,
      );
      // Refresh from the server so the seats shown are the true count.
      await fetchEvents(filters);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
    } finally {
      setBookingId(null);
    }
  }

  return (
    <div>
      <h2 className="text-xl font-bold">Welcome, {userName}</h2>
      <p className="mt-1 text-gray-600">Upcoming events — pick one and book.</p>

      {/* Search and filter controls */}
      <div className="mt-6 rounded-lg bg-white p-4 shadow">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <input
            type="text"
            placeholder="Search by name"
            value={filters.name}
            onChange={(e) => setFilters({ ...filters, name: e.target.value })}
            className="min-w-0 rounded border px-3 py-2"
          />
          <input
            type="text"
            placeholder="Venue"
            value={filters.venue}
            onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
            className="min-w-0 rounded border px-3 py-2"
          />
          <select
            value={filters.category}
            onChange={(e) =>
              setFilters({ ...filters, category: e.target.value })
            }
            className="min-w-0 rounded border px-3 py-2"
          >
            <option value="">All categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
          <div className="col-span-2 flex gap-2">
            <input
              type="date"
              value={filters.from}
              onChange={(e) => setFilters({ ...filters, from: e.target.value })}
              className="w-full min-w-0 rounded border px-3 py-2"
              title="From date"
            />
            <input
              type="date"
              value={filters.to}
              onChange={(e) => setFilters({ ...filters, to: e.target.value })}
              className="w-full min-w-0 rounded border px-3 py-2"
              title="To date"
            />
          </div>
          <input
            type="number"
            min="0"
            placeholder="Min price ₹"
            value={filters.minPrice}
            onChange={(e) =>
              setFilters({ ...filters, minPrice: e.target.value })
            }
            className="min-w-0 rounded border px-3 py-2"
          />
          <input
            type="number"
            min="0"
            placeholder="Max price ₹"
            value={filters.maxPrice}
            onChange={(e) =>
              setFilters({ ...filters, maxPrice: e.target.value })
            }
            className="min-w-0 rounded border px-3 py-2"
          />
          <button
            type="button"
            onClick={handleSearch}
            className="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          >
            Search
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="rounded bg-gray-200 px-4 py-2 font-medium hover:bg-gray-300"
          >
            Clear
          </button>
        </div>
      </div>

      {success && (
        <p className="mt-4 rounded bg-green-50 px-3 py-2 text-sm text-green-800">
          {success}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-gray-600">Loading events…</p>
      ) : events.length === 0 ? (
        <p className="mt-6 text-gray-600">No events found.</p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {events.map((event) => {
            const started = new Date(event.date) <= new Date();
            const soldOut = event.seatsAvailable <= 0;
            const disabled = started || soldOut;
            const count = tickets[event.id] ?? 1;
            return (
              <div
                key={event.id}
                className="rounded-lg bg-white p-5 shadow"
              >
                <div className="flex items-start justify-between">
                  <h3 className="text-lg font-bold">{event.name}</h3>
                  <span className="rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                    {event.category}
                  </span>
                </div>
                <p className="mt-1 text-sm text-gray-600">{event.venue}</p>
                <p className="mt-1 text-sm text-gray-600">
                  {new Date(event.date).toLocaleString()}
                </p>
                <p className="mt-2 text-lg font-semibold">₹{event.price}</p>
                <p className="text-sm text-gray-600">
                  {soldOut
                    ? 'Sold out'
                    : `${event.seatsAvailable} seat${event.seatsAvailable === 1 ? '' : 's'} left`}
                  {started && !soldOut ? ' — already started' : ''}
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <label className="text-sm">
                    Tickets{' '}
                    <input
                      type="number"
                      min="1"
                      max={Math.max(event.seatsAvailable, 1)}
                      value={count}
                      disabled={disabled}
                      onChange={(e) =>
                        setTickets({
                          ...tickets,
                          [event.id]: Number(e.target.value),
                        })
                      }
                      className="w-20 rounded border px-2 py-1"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={disabled || bookingId === event.id}
                    onClick={() => handleBook(event)}
                    className="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {bookingId === event.id
                      ? 'Booking…'
                      : soldOut
                        ? 'Sold out'
                        : started
                          ? 'Started'
                          : 'Book'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
