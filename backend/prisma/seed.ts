import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

// Demo seed data: one admin account and one event per category.
// Upsert is used everywhere, so running the seed twice does not
// create duplicates — it just keeps the same records.
async function main() {
  const adminPassword = await bcrypt.hash('Admin@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@eventbook.com' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@eventbook.com',
      password: adminPassword,
      role: 'ADMIN',
    },
  });
  console.log(`Admin: ${admin.name} <${admin.email}> (role ${admin.role})`);

  const events = [
    {
      code: 'ROCK-001',
      name: 'Rock Night Live',
      venue: 'Bal Gandharva Hall, Chh. Sambhajinagar',
      category: 'concert',
      date: daysFromNow(14),
      price: 499,
      seatsAvailable: 200,
    },
    {
      code: 'CONF-001',
      name: 'Tech Summit 2027',
      venue: 'Aurangabad Convention Centre',
      category: 'conference',
      date: daysFromNow(21),
      price: 1999,
      seatsAvailable: 150,
    },
    {
      code: 'SPORTS-001',
      name: 'Cricket Premier League Final',
      venue: 'MCA Stadium, Pune',
      category: 'sports',
      date: daysFromNow(30),
      price: 999,
      seatsAvailable: 500,
    },
    {
      code: 'THEATRE-001',
      name: 'Shakespeare in the Park',
      venue: 'Tagore Theatre',
      category: 'theatre',
      date: daysFromNow(10),
      price: 299,
      seatsAvailable: 120,
    },
  ];

  for (const event of events) {
    const created = await prisma.event.upsert({
      where: { code: event.code },
      update: {},
      create: event,
    });
    console.log(
      `Event: ${created.code} — ${created.name} (${created.category}), ₹${created.price}, ${created.seatsAvailable} seats, ${created.date.toISOString()}`,
    );
  }

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
