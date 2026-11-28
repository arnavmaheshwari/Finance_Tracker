import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { config } from 'dotenv';

config({ path: '../../.env' });
config({ path: '.env' });
const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed script is DEV-ONLY and cannot run in production');
  }

  let seedAdmin = await prisma.user.findFirst({
    where: { role: 'ADMIN', deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  if (!seedAdmin) {
    const devAccount = await prisma.user.findUnique({
      where: { email: 'dev@finance-tracker.local' },
    });
    if (devAccount) {
      throw new Error(
        'The development email is already in use by a non-admin account.',
      );
    }

    seedAdmin = await prisma.user.create({
      data: {
        name: 'Dev Admin',
        email: 'dev@finance-tracker.local',
        passwordHash: await bcrypt.hash('DevAdmin123!', 12),
        role: 'ADMIN',
      },
    });
  }

  const sources = [
    ['Credit Card', 'CREDIT_CARD'],
    ['Debit Card', 'DEBIT_CARD'],
    ['UPI', 'UPI'],
    ['Cash', 'CASH'],
    ['Bank Transfer', 'BANK_TRANSFER'],
    ['Pluxee', 'PREPAID_CARD'],
  ] as const;
  for (const [name, type] of sources) {
    const existing = await prisma.paymentSource.findFirst({
      where: { userId: seedAdmin.id, name, deletedAt: null },
    });
    if (!existing) {
      await prisma.paymentSource.create({
        data: {
          userId: seedAdmin.id,
          name,
          type,
          currentBalance: ['UPI', 'DEBIT_CARD', 'BANK_TRANSFER'].includes(type)
            ? null
            : 0,
        },
      });
    }
  }
  console.log('DEV seed complete');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
