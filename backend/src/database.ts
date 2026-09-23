import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Configure DATABASE_URL in backend/.env');

const adapter = new PrismaPg({
  connectionString,
  max: 5,
  connectionTimeoutMillis: 3000,
  idleTimeoutMillis: 10000,
  statement_timeout: 5000,
}, {
  onPoolError: () => console.error('Database connection unavailable.'),
  onConnectionError: () => console.error('Database connection unavailable.'),
});

export const database = new PrismaClient({ adapter, log: [] });
