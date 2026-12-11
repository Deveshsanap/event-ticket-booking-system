import { useState } from 'react';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

export default function App() {
  const { user, logout } = useAuth();
  const [page, setPage] = useState<'login' | 'register'>('login');

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white shadow">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-2xl font-bold">EventBook</h1>
            <p className="text-sm text-gray-500">Event Ticket Booking System</p>
          </div>
          {user && (
            <button
              type="button"
              onClick={logout}
              className="rounded bg-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-300"
            >
              Log out
            </button>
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
        ) : (
          <div>
            <h2 className="text-xl font-bold">Welcome, {user.name}</h2>
            <p className="mt-2 text-gray-600">
              Logged in as {user.email} ({user.role}).
            </p>
            <p className="mt-2 text-gray-600">
              Dashboard placeholder — the events list comes next.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
