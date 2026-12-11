import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import bookingRoutes from './routes/booking.routes';
import eventRoutes from './routes/event.routes';

const app = express();

// The frontend runs on a different origin in production, so the live
// frontend origin must be allowed explicitly. CORS_ORIGINS is a
// comma-separated allowlist set on the host; local dev (Vite on 5173)
// is always allowed so local development works exactly as before.
const allowedOrigins = [
  'http://localhost:5173',
  ...(process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
];
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/events', eventRoutes);

export default app;
