import { useEffect, useState, type FormEvent } from 'react';
import { del, get, post, put } from '../api';
import type { Event } from './EventsPage';

interface EventForm {
  code: string;
  name: string;
  venue: string;
  category: string;
  date: string;
  price: string;
  seats: string;
}

const emptyForm: EventForm = {
  code: '',
  name: '',
  venue: '',
  category: 'concert',
  date: '',
  price: '',
  seats: '',
};

// Admin only: create, edit and delete events, and add seats.
// Every action refreshes the list and reports success or the
// backend's error message.
export default function AdminPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [createForm, setCreateForm] = useState<EventForm>(emptyForm);
  const [editing, setEditing] = useState<Event | null>(null);
  const [editForm, setEditForm] = useState<EventForm>(emptyForm);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [addSeats, setAddSeats] = useState<Record<number, string>>({});

  async function loadEvents() {
    try {
      const data = await get<Event[]>('/events');
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load events');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  function toIso(localDateTime: string): string {
    return new Date(localDateTime).toISOString();
  }

  // "2026-12-25T19:00" for a datetime-local input, from a stored ISO date.
  function toLocalInput(isoDate: string): string {
    return new Date(isoDate).toISOString().slice(0, 16);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const created = await post<Event>('/events', {
        code: createForm.code,
        name: createForm.name,
        venue: createForm.venue,
        category: createForm.category,
        date: toIso(createForm.date),
        price: Number(createForm.price),
        seatsAvailable: Number(createForm.seats),
      });
      setSuccess(`Created event ${created.code} — ${created.name}.`);
      setCreateForm(emptyForm);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create event');
    }
  }

  function startEdit(event: Event) {
    setEditing(event);
    setEditForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      date: toLocalInput(event.date),
      price: String(event.price),
      seats: String(event.seatsAvailable),
    });
    setError('');
    setSuccess('');
  }

  async function handleEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError('');
    setSuccess('');
    try {
      const updated = await put<Event>(`/events/${editing.id}`, {
        code: editForm.code,
        name: editForm.name,
        venue: editForm.venue,
        category: editForm.category,
        date: toIso(editForm.date),
        price: Number(editForm.price),
        seatsAvailable: Number(editForm.seats),
      });
      setSuccess(`Updated event ${updated.code} — ${updated.name}.`);
      setEditing(null);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update event');
    }
  }

  async function handleDelete(event: Event) {
    setError('');
    setSuccess('');
    try {
      await del(`/events/${event.id}`);
      setSuccess(`Deleted event ${event.code} — ${event.name}.`);
      setConfirmDeleteId(null);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete event');
    }
  }

  async function handleAddSeats(event: Event) {
    const seats = Number(addSeats[event.id]);
    setError('');
    setSuccess('');
    try {
      const updated = await post<Event>(`/events/${event.id}/add-seats`, {
        seats,
      });
      setSuccess(
        `Added ${seats} seats to ${updated.code} — now ${updated.seatsAvailable} seats.`,
      );
      setAddSeats({ ...addSeats, [event.id]: '' });
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add seats');
    }
  }

  const inputClass = 'rounded border px-3 py-2';

  return (
    <div>
      <h2 className="text-xl font-bold">Admin — Manage Events</h2>
      <p className="mt-1 text-gray-600">
        Create, edit and delete events, and add seats.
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

      {/* Create event */}
      <form
        onSubmit={handleCreate}
        className="mt-6 rounded-lg bg-white p-4 shadow"
      >
        <h3 className="font-bold">Create event</h3>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <input
            required
            placeholder="Code (e.g. ROCK-002)"
            value={createForm.code}
            onChange={(e) =>
              setCreateForm({ ...createForm, code: e.target.value })
            }
            className={inputClass}
          />
          <input
            required
            placeholder="Name"
            value={createForm.name}
            onChange={(e) =>
              setCreateForm({ ...createForm, name: e.target.value })
            }
            className={inputClass}
          />
          <input
            required
            placeholder="Venue"
            value={createForm.venue}
            onChange={(e) =>
              setCreateForm({ ...createForm, venue: e.target.value })
            }
            className={inputClass}
          />
          <select
            value={createForm.category}
            onChange={(e) =>
              setCreateForm({ ...createForm, category: e.target.value })
            }
            className={inputClass}
          >
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
          <input
            required
            type="datetime-local"
            value={createForm.date}
            onChange={(e) =>
              setCreateForm({ ...createForm, date: e.target.value })
            }
            className={inputClass}
          />
          <input
            required
            type="number"
            min="0"
            placeholder="Price ₹"
            value={createForm.price}
            onChange={(e) =>
              setCreateForm({ ...createForm, price: e.target.value })
            }
            className={inputClass}
          />
          <input
            required
            type="number"
            min="0"
            placeholder="Seats"
            value={createForm.seats}
            onChange={(e) =>
              setCreateForm({ ...createForm, seats: e.target.value })
            }
            className={inputClass}
          />
          <button
            type="submit"
            className="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
          >
            Create event
          </button>
        </div>
      </form>

      {/* Edit event */}
      {editing && (
        <form
          onSubmit={handleEdit}
          className="mt-6 rounded-lg bg-yellow-50 p-4 shadow"
        >
          <h3 className="font-bold">Edit event — {editing.code}</h3>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <input
              required
              placeholder="Code"
              value={editForm.code}
              onChange={(e) =>
                setEditForm({ ...editForm, code: e.target.value })
              }
              className={inputClass}
            />
            <input
              required
              placeholder="Name"
              value={editForm.name}
              onChange={(e) =>
                setEditForm({ ...editForm, name: e.target.value })
              }
              className={inputClass}
            />
            <input
              required
              placeholder="Venue"
              value={editForm.venue}
              onChange={(e) =>
                setEditForm({ ...editForm, venue: e.target.value })
              }
              className={inputClass}
            />
            <select
              value={editForm.category}
              onChange={(e) =>
                setEditForm({ ...editForm, category: e.target.value })
              }
              className={inputClass}
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
            <input
              required
              type="datetime-local"
              value={editForm.date}
              onChange={(e) =>
                setEditForm({ ...editForm, date: e.target.value })
              }
              className={inputClass}
            />
            <input
              required
              type="number"
              min="0"
              placeholder="Price ₹"
              value={editForm.price}
              onChange={(e) =>
                setEditForm({ ...editForm, price: e.target.value })
              }
              className={inputClass}
            />
            <input
              required
              type="number"
              min="0"
              placeholder="Seats"
              value={editForm.seats}
              onChange={(e) =>
                setEditForm({ ...editForm, seats: e.target.value })
              }
              className={inputClass}
            />
            <button
              type="submit"
              className="rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
            >
              Save changes
            </button>
          </div>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="mt-3 text-sm font-medium text-gray-600 hover:underline"
          >
            Cancel edit
          </button>
        </form>
      )}

      {/* Event list with Edit / Delete / Add seats */}
      {loading ? (
        <p className="mt-6 text-gray-600">Loading events…</p>
      ) : events.length === 0 ? (
        <p className="mt-6 text-gray-600">No events yet — create one above.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {events.map((event) => (
            <div key={event.id} className="rounded-lg bg-white p-5 shadow">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold">
                    {event.name}{' '}
                    <span className="text-sm font-normal text-gray-500">
                      ({event.code})
                    </span>
                  </h3>
                  <p className="mt-1 text-sm text-gray-600">
                    {event.venue} — {new Date(event.date).toLocaleString()}
                  </p>
                  <p className="text-sm text-gray-600">
                    {event.category} — ₹{event.price} —{' '}
                    {event.seatsAvailable} seats left
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => startEdit(event)}
                  className="rounded bg-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-300"
                >
                  Edit
                </button>
                {confirmDeleteId === event.id ? (
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-medium text-red-700">
                      Delete this event?
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(event)}
                      className="rounded bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700"
                    >
                      Yes, delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded bg-gray-200 px-3 py-2 text-sm font-medium hover:bg-gray-300"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(event.id)}
                    className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                  >
                    Delete
                  </button>
                )}
                <span className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    placeholder="Seats"
                    value={addSeats[event.id] ?? ''}
                    onChange={(e) =>
                      setAddSeats({ ...addSeats, [event.id]: e.target.value })
                    }
                    className="w-24 rounded border px-2 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSeats(event)}
                    className="rounded bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
                  >
                    Add seats
                  </button>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
