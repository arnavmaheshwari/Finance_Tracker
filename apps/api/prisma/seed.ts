import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed script is DEV-ONLY and cannot run in production');
  }

  const passwordHash = await bcrypt.hash('DevAdmin123!', 12);
  await prisma.user.upsert({
    where: { email: 'dev@finance-tracker.local' },
    update: {},
    create: {
      name: 'Dev Admin',
      email: 'dev@finance-tracker.local',
      passwordHash,
      role: 'ADMIN',
    },
  });

  const devUser = await prisma.user.findUnique({
    where: { email: 'dev@finance-tracker.local' },
  });
  if (devUser) {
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
        where: { userId: devUser.id, name, deletedAt: null },
      });
      if (!existing) {
        await prisma.paymentSource.create({
          data: { userId: devUser.id, name, type },
        });
      }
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
