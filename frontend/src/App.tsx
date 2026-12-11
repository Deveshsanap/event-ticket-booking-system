import { useState } from 'react';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import EventsPage from './pages/EventsPage';
import MyBookingsPage from './pages/MyBookingsPage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const { user, logout } = useAuth();
  const [page, setPage] = useState<'login' | 'register'>('login');
  const [view, setView] = useState<'events' | 'bookings' | 'admin'>('events');

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white shadow">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-2xl font-bold">EventBook</h1>
            <p className="text-sm text-gray-500">Event Ticket Booking System</p>
          </div>
          {user && (
            <div className="flex items-center gap-2">
              <nav className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setView('events')}
                  className={`rounded px-4 py-2 text-sm font-medium ${
                    view === 'events'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 hover:bg-gray-300'
                  }`}
                >
                  Events
                </button>
                <button
                  type="button"
                  onClick={() => setView('bookings')}
                  className={`rounded px-4 py-2 text-sm font-medium ${
                    view === 'bookings'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-200 hover:bg-gray-300'
                  }`}
                >
                  My Bookings
                </button>
                {user.role === 'ADMIN' && (
                  <button
                    type="button"
                    onClick={() => setView('admin')}
                    className={`rounded px-4 py-2 text-sm font-medium ${
                      view === 'admin'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-200 hover:bg-gray-300'
                    }`}
                  >
                    Admin
                  </button>
                )}
              </nav>
              <button
                type="button"
                onClick={logout}
                className="rounded bg-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-300"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        {!user ? (
          page === 'login' ? (
            <LoginPage onSwitchToRegister={() => setPage('register')} />
          ) : (
            <RegisterPage onSwitchToLogin={() => setPage('login')} />
          )
        ) : view === 'events' ? (
          <EventsPage userName={user.name} />
        ) : view === 'bookings' ? (
          <MyBookingsPage />
        ) : (
          <AdminPage />
        )}
      </main>
    </div>
  );
}
