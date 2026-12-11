// Tiny fetch wrapper for the backend API.
// Locally, calls go to relative /api/... paths and the Vite dev server
// proxies those to the backend on port 5000, so local dev needs no
// backend URL in code. In production the frontend is served from a
// different origin than the backend, so VITE_API_URL (set on the host)
// points at the live backend; unset, it falls back to the relative
// paths local dev uses.
// Every request carries the JWT from localStorage, when logged in.
const API_BASE = import.meta.env.VITE_API_URL ?? '';
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = localStorage.getItem('token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}/api${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const get = <T>(path: string) => api<T>(path);

export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const put = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'PUT', body: JSON.stringify(body) });

export const del = <T>(path: string) => api<T>(path, { method: 'DELETE' });
