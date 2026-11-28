import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { createInterface } from 'node:readline';
import { PasswordService } from '../src/auth/password.service';

config({ path: '../../.env' });
config({ path: '.env' });

const prisma = new PrismaClient();
const passwords = new PasswordService();

function ask(question: string) {
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise<string>((resolve) => {
    prompt.question(question, (answer) => {
      prompt.close();
      resolve(answer.trim());
    });
  });
}

function askSecret(question: string) {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error('Run password recovery from an interactive terminal.');
  }

  return new Promise<string>((resolve, reject) => {
    let value = '';
    const input = process.stdin;
    const finish = (error?: Error) => {
      input.off('data', onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk: Buffer) => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') {
          finish(new Error('Password recovery cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          finish();
          return;
        }
        if (character === '\u0008' || character === '\u007f') {
          value = Array.from(value).slice(0, -1).join('');
          continue;
        }
        if (character >= ' ') value += character;
      }
    };

    process.stdout.write(question);
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

async function recoverAdmin() {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log('Usage: corepack pnpm --dir apps/api auth:recover-admin');
    console.log('Requires local database access and an interactive terminal.');
    return;
  }

  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error('Run password recovery from an interactive terminal.');
  }

  const email = (await ask('Administrator email: ')).toLowerCase();
  if (!email) throw new Error('Administrator email is required.');

  const admin = await prisma.user.findFirst({
    where: { email, role: 'ADMIN', isActive: true, deletedAt: null },
    select: { id: true },
  });
  if (!admin) {
    throw new Error(
      'No active administrator account was found for that email.',
    );
  }

  const password = await askSecret('New temporary password (input hidden): ');
  const confirmation = await askSecret('Confirm temporary password: ');
  if (password !== confirmation) {
    throw new Error('The passwords do not match.');
  }
  if (!passwords.validatePolicy(password)) {
    throw new Error(
      'Password must be at least 12 characters and include lowercase, uppercase, and a number.',
    );
  }

  const passwordHash = await passwords.hash(password);
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const currentAdmin = await tx.user.findFirst({
      where: {
        id: admin.id,
        role: 'ADMIN',
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!currentAdmin) {
      throw new Error('Administrator account is no longer active.');
    }

    await tx.user.update({
      where: { id: currentAdmin.id },
      data: { passwordHash, mustChangePassword: true },
    });
    await tx.refreshSession.updateMany({
      where: {
        userId: currentAdmin.id,
        deletedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });
  });

  console.log(
    'Password reset. Sign in with the temporary password and change it immediately.',
  );
}

recoverAdmin()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : 'Password recovery failed.',
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
