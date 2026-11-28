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
  console.log('DEV seed complete');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
