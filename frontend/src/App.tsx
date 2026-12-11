import { useAuth } from './context/AuthContext';

export default function App() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white shadow">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <h1 className="text-2xl font-bold">EventBook</h1>
          <p className="text-sm text-gray-500">Event Ticket Booking System</p>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <p className="text-lg">
          {user
            ? `Welcome back, ${user.name}.`
            : 'Welcome to EventBook — log in to book tickets.'}
        </p>
        <p className="mt-2 text-gray-600">
          Frontend skeleton — login page and dashboard come next.
        </p>
      </main>
    </div>
  );
}
