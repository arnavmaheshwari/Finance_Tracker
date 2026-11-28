import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

config({ path: '../../.env' });
config({ path: '.env' });
const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed script is DEV-ONLY and cannot run in production');
  }

  const seedAdmin = await prisma.user.findFirst({
    where: { role: 'ADMIN', deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });

  if (!seedAdmin) {
    throw new Error(
      'Create an administrator with First-run setup before running the development seed.',
    );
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
