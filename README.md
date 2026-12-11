# Event Ticket Booking System

## Overview

A full-stack event ticket booking app, built from scratch for the Incubyte Software Craftsperson Apprentice take-home assessment.

**Live demo:** https://event-ticket-booking-system-kappa.vercel.app — log in with the demo admin account (`admin@eventbook.com` / `Admin@123`) to try it, including the admin pages. The backend runs on Render's free tier, so the first request after a period of inactivity can take up to a minute while it wakes, and the demo data resets to the seeded admin + 4 sample events whenever the backend restarts.

Users register and log in, browse upcoming events, search and filter them, book tickets, and manage their bookings. Admins create, edit and delete events and add seats. All bookings follow the business rules in the assessment brief: unique event codes, validated ticket counts, no booking past events, and owner-only cancellation before the event starts, with seats returned on cancel.

## Tech stack

- **Backend:** Node.js (v24), TypeScript, Express, Prisma, SQLite (file database, `backend/prisma/dev.db`), bcryptjs, JSON Web Tokens
- **Frontend:** React 19, Vite 6, TypeScript, Tailwind CSS 4
- **Tests:** Vitest + Supertest (backend)

## Project structure

```
event-ticket-booking-app/
├── backend/                 # Express API + Prisma + tests
│   ├── prisma/
│   │   ├── schema.prisma    # User / Event / Booking models
│   │   ├── seed.ts          # Demo admin + 4 sample events
│   │   └── migrations/      # 20261211050328_init
│   ├── src/
│   │   ├── app.ts           # Express app, mounts /api/auth, /api/events, /api/bookings
│   │   ├── index.ts         # Listens on PORT (default 5000)
│   │   ├── prisma.ts        # Shared Prisma client
│   │   ├── middleware/auth.ts   # authenticate (JWT) + requireAdmin
│   │   ├── services/        # auth.service, event.service, booking.service
│   │   ├── routes/          # auth.routes, event.routes, booking.routes
│   │   └── utils/jwt.ts     # signToken
│   └── tests/               # auth, auth.middleware, events, bookings (47 tests)
├── frontend/                # React + Vite SPA
│   ├── src/
│   │   ├── api.ts           # fetch wrapper, attaches the JWT, surfaces backend errors
│   │   ├── context/AuthContext.tsx   # login / register / logout, token in localStorage
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx
│   │   │   ├── RegisterPage.tsx
│   │   │   ├── EventsPage.tsx        # Dashboard: search, filter, book
│   │   │   ├── MyBookingsPage.tsx    # My bookings + cancel
│   │   │   └── AdminPage.tsx         # Admin only: create / edit / delete / add seats
│   │   └── App.tsx          # Events / My Bookings / Admin navigation
│   └── vite.config.ts       # Dev server on 5173, proxies /api to http://localhost:5000
├── prompts/                 # Full, unedited AI chat history for this build
└── README.md
```

## Getting started

### Prerequisites

- Node.js v24 (or newer) and npm

### Backend

```bash
cd backend
npm install
cp .env.example .env        # set DATABASE_URL and JWT_SECRET
npx prisma migrate deploy   # creates the SQLite database
npm run seed                # demo admin + 4 sample events (optional)
npm run dev                 # starts the API on http://localhost:5000
```

For production: `npm run build` then `npm start`.

### Frontend

```bash
cd frontend
npm install
npm run dev                 # starts on http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:5000`, so the frontend talks to the backend with relative paths. For production: `npm run build` then `npm run preview`.

### Demo accounts

Seeded by `npm run seed` in `backend/`:

| Role  | Email                 | Password   |
|-------|-----------------------|------------|
| Admin | admin@eventbook.com   | Admin@123  |

Register a normal user from the Register page. The Admin tab in the app only appears for users with the `ADMIN` role.

## Running the tests

```bash
cd backend
npm test
```

Tests run against a separate test database (`backend/prisma/test.db`), never the dev database. `npm run test:watch` runs Vitest in watch mode.

## Seeding demo data

```bash
cd backend
npm run seed
```

Creates the admin account above and 4 sample events (one per category: concert, conference, sports, theatre), dated relative to the day you run it. Re-running the seed does not duplicate anything (upserts by email / event code).

## Screenshots

All screenshots are real captures of the running app (logged in as the demo admin, `admin@eventbook.com`).

### Login page

![Login page](screenshots/login.png)

### Events dashboard

![Events dashboard](screenshots/events-dashboard.png)

### Dashboard after booking 2 tickets

The success message shows, and Rock Night Live drops from 200 to 198 seats left.

![Dashboard after booking 2 tickets](screenshots/after-booking.png)

### Admin page

![Admin page](screenshots/admin.png)

### My Bookings page

![My Bookings page](screenshots/my-bookings.png)

## API reference

Base URL: `http://localhost:5000/api`. Protected endpoints need `Authorization: Bearer <token>`.

| # | Method | Endpoint | Auth | Description |
|---|--------|----------|------|-------------|
| 1 | POST | `/api/auth/register` | — | Register a user; returns the user and a JWT (201). Duplicate email → 400 |
| 2 | POST | `/api/auth/login` | — | Log in; returns the user and a JWT (200). Wrong credentials → 401 |
| 3 | POST | `/api/events` | Admin | Create an event (201). Duplicate event code → 400 |
| 4 | GET | `/api/events` | — | List events, earliest first |
| 5 | GET | `/api/events/search?name=&venue=&category=&from=&to=&minPrice=&maxPrice=` | — | Search events by name, venue, category, date range, or price range |
| 6 | PUT | `/api/events/:id` | Admin | Update an event. Unknown id → 404, code clash → 400 |
| 7 | DELETE | `/api/events/:id` | Admin | Delete an event. Unknown id → 404 |
| 8 | POST | `/api/events/:id/book` | User | Book tickets, body `{ "tickets": 2 }` (201). Seats decrease in the same transaction |
| 9 | POST | `/api/events/:id/add-seats` | Admin | Add seats, body `{ "seats": 50 }` |
| 10 | GET | `/api/bookings/me` | User | My bookings, newest first, with the event attached |
| 11 | POST | `/api/bookings/:id/cancel` | User | Cancel my booking; seats return to the event |

## Business rules

- **Unique event code:** creating or updating an event with a code that already exists is rejected with `Event code already exists`.
- **Ticket count:** must be a whole number of at least 1 and not more than the seats available; invalid requests are rejected and never change the seat count.
- **No booking past events:** booking an event that has already started is rejected with `Event has already started`.
- **Booking record:** stores the user, the event, the ticket count, the total price (price at booking time × tickets), the booking date/time, and a status (`CONFIRMED` / `CANCELLED`).
- **Cancellation:** only the booking's owner can cancel, only before the event starts. A cancelled booking's tickets return to the event's seats, and cancelling twice is rejected with `Booking already cancelled`.
- **Booking + seat change are atomic:** the booking is created and the seats decreased in one database transaction, so they either both happen or neither does. Same for cancel + returning seats.
- **Admin only:** creating, updating, deleting events and adding seats need the `ADMIN` role (403 otherwise).

## Test report

47 backend tests, 4 test files. Verbatim output of `npm test` in `backend/`, run on 11 Dec 2026:

```
> event-ticket-booking-backend@0.1.0 test
> vitest run

The CJS build of Vite's Node API is deprecated. See https://vite.dev/guide/troubleshooting.html#vite-cjs-node-api-deprecated for more details.

 RUN  v2.1.9 /home/hatch/workspace/incubyte-assessment/event-ticket-booking-app/backend

 ✓ tests/events.test.ts (23 tests) 5215ms
   ✓ events > an admin creates an event and gets 201 with the event back 300ms
   ✓ events > GET /api/events lists the events that were created 302ms
   ✓ PUT and DELETE /api/events/:id > updating the code to another event’s code gets 400 373ms
   ✓ PUT and DELETE /api/events/:id > an admin deletes an event and gets 200 378ms
   ✓ POST /api/events/:id/add-seats > a non-admin gets 403 when adding seats 306ms
   ✓ POST /api/events/:id/add-seats > adding 0, negative, or fractional seats gets 400 349ms
 ✓ tests/bookings.test.ts (15 tests) 3933ms
   ✓ GET /api/bookings/me and POST /api/bookings/:id/cancel > GET /api/bookings/me returns only my own bookings, newest first, with the event attached 402ms
   ✓ GET /api/bookings/me and POST /api/bookings/:id/cancel > cancelling someone else’s booking returns 403 459ms
   ✓ GET /api/bookings/me and POST /api/bookings/:id/cancel > cancelling the same booking twice returns 400 388ms
   ✓ GET /api/bookings/me and POST /api/bookings/:id/cancel > cancelling a booking for an event that already started returns 400 305ms
   ✓ GET /api/bookings/me and POST /api/bookings/:id/cancel > cancelling without a token returns 401 351ms
 ✓ tests/auth.test.ts (5 tests) 1539ms
   ✓ POST /api/auth/register > registers a new user and returns 201 with a token 400ms
   ✓ POST /api/auth/login > logs in with correct credentials and returns 200 with a token 407ms
   ✓ POST /api/auth/login > returns 401 with a wrong password 409ms
 ✓ tests/auth.middleware.test.ts (4 tests) 186ms

 Test Files  4 passed (4)
      Tests  47 passed (47)
   Start at  11:26:18
   Duration  12.00s (transform 259ms, setup 35ms, collect 691ms, tests 10.87s, environment 0ms, prepare 126ms)
```

## My AI Usage

**Who drove this build:** I (Devesh Vijay Sanap) drove it step by step, in 20 steps plus one polish fix, one at a time. For each step I gave the AI an exact instruction — what to build, which file, which endpoint or behaviour — and I reviewed that step's output (the red failing test, the green test run, the build output, the live check) before giving the next step. I made all the decisions: the stack (Node.js + TypeScript + Express + Prisma + SQLite file database, bcryptjs, JWT; React + Vite + TypeScript + Tailwind CSS on the frontend), the ports (backend 5000, frontend 5173), the working rules (no code copied from the earlier finished implementation, no word "rebuild" anywhere, small commits each with a `Co-authored-by: Muse` trailer), the seed data (admin account + 4 events), and the order of work (backend test-first, then seed, then frontend pages, then README and prompts, screenshots, the polish fix, GitHub repo and CI, and a final verification from a fresh clone).

**What the AI (Muse) did:** it was my coding assistant. For each backend step it wrote the failing test first, showed it failing, then wrote the smallest implementation that made it pass, ran the tests, and showed the output. For the frontend steps it wrote the pages, ran the production build, and showed the output. It also verified behaviour live through the frontend proxy — logging in, searching, booking, cancelling, and the full admin cycle (create → add seats → edit → delete) — and reset the demo database to its seeded state after each live check so the demo data stayed clean. For the later steps it took real screenshots of the running app, fixed a search-filter layout overflow I asked for, pushed the repo to GitHub (through the GitHub API, and the CI workflow file through the web UI, because the stored token could not do either directly), and verified the whole thing from a fresh clone — backend tests, frontend build, and a live smoke test of register, login, list, book, My Bookings, cancel, and the admin page.

**What the AI did not do:** it took no design decision on its own, started no step before I asked for it, and copied no code from the earlier finished implementation. Every file was written fresh in this repo, in the open, one step at a time.

**Reflection — what worked:** test-first caught real problems early. Running the test files in parallel against one SQLite file caused flaky 401s (one file's cleanup wiped another file's admin user mid-test) — fixed by running test files serially. Test runs were polluting the dev database — fixed by pinning tests to a separate `test.db`. Small steps meant every change was reviewed while it was still small enough to understand, which is how I can explain each file in an interview.

**Reflection — what to be careful about:** a test can pass for the wrong reason. Several "unknown id → 404" tests passed while the route was still missing, only because a missing route also returns 404. So a green suite was never trusted on its own — each step was also checked against the real behaviour (the live checks above). That is the habit I want to keep: tests first, but verify against the running app too.

The chat history for this build, through the Step 20 completion message, is in `prompts/chat-session.md` — every user message and assistant reply, word for word. (A second chat, "Incubyte — Stages & Prep", independently verified each step against the files and tests; its history is not in this repo.)
