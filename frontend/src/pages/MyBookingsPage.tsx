import { useEffect, useState } from 'react';
import { get, post } from '../api';

interface Booking {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  status: 'CONFIRMED' | 'CANCELLED';
  bookedAt: string;
  event: {
    id: number;
    code: string;
    name: string;
    venue: string;
    category: string;
    date: string;
    price: number;
    seatsAvailable: number;
  };
}

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const data = await get<Booking[]>('/bookings/me');
        setBookings(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load bookings');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleCancel(booking: Booking) {
    setError('');
    setSuccess('');
    setCancellingId(booking.id);
    try {
      const updated = await post<Booking>(`/bookings/${booking.id}/cancel`, {});
      setBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? updated : b)),
      );
      setSuccess(`Cancelled your booking for ${booking.event.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed');
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div>
      <h2 className="text-xl font-bold">My Bookings</h2>
      <p className="mt-1 text-gray-600">
        Your bookings, newest first. Cancel any confirmed booking before its
        event starts.
      </p>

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
        <p className="mt-6 text-gray-600">Loading bookings…</p>
      ) : bookings.length === 0 ? (
        <p className="mt-6 text-gray-600">
          You have no bookings yet — go to Events and book one.
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {bookings.map((booking) => {
            const started = new Date(booking.event.date) <= new Date();
            const canCancel = booking.status === 'CONFIRMED' && !started;
            return (
              <div
                key={booking.id}
                className="rounded-lg bg-white p-5 shadow"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-bold">
                      {booking.event.name}
                    </h3>
                    <p className="mt-1 text-sm text-gray-600">
                      {booking.event.venue} —{' '}
                      {new Date(booking.event.date).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`rounded px-2 py-1 text-xs font-medium ${
                      booking.status === 'CONFIRMED'
                        ? 'bg-green-50 text-green-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-gray-600">
                  {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}{' '}
                  — ₹{booking.totalPrice}
                </p>
                <p className="text-sm text-gray-500">
                  Booked on {new Date(booking.bookedAt).toLocaleString()}
                </p>
                {canCancel && (
                  <button
                    type="button"
                    disabled={cancellingId === booking.id}
                    onClick={() => handleCancel(booking)}
                    className="mt-3 rounded bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {cancellingId === booking.id ? 'Cancelling…' : 'Cancel'}
                  </button>
                )}
                {booking.status === 'CONFIRMED' && started && (
                  <p className="mt-3 text-sm text-gray-500">
                    This event has already started, so it can no longer be
                    cancelled.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
