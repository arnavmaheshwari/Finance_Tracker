import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';

describe('AuthService.setupAdmin', () => {
  it('checks and creates the first admin in a serializable transaction', async () => {
    const transaction = {
      user: {
        count: vi.fn(async () => 1),
        create: vi.fn(),
      },
    };
    const prisma = {
      $transaction: vi.fn(
        async (callback: (tx: typeof transaction) => Promise<unknown>) =>
          callback(transaction),
      ),
    };
    const service = new AuthService(
      prisma as never,
      {
        validatePolicy: vi.fn(() => true),
        hash: vi.fn(async () => 'password-hash'),
      } as never,
      {} as never,
    );

    await expect(
      service.setupAdmin({
        name: 'Admin',
        email: 'admin@example.local',
        password: 'StrongPassword123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10_000,
    });
    expect(transaction.user.create).not.toHaveBeenCalled();
  });
});

describe('AuthService.session', () => {
  it('returns the active user password-change requirement', async () => {
    const prisma = {
      user: {
        findFirst: vi.fn(async () => ({
          id: 'admin-1',
          email: 'admin@example.local',
          role: 'ADMIN',
          mustChangePassword: true,
        })),
      },
    };
    const service = new AuthService(prisma as never, {} as never, {} as never);

    await expect(service.session('admin-1')).resolves.toEqual({
      id: 'admin-1',
      email: 'admin@example.local',
      role: 'ADMIN',
      mustChangePassword: true,
    });
  });

  it('rejects inactive or missing users', async () => {
    const prisma = {
      user: { findFirst: vi.fn(async () => null) },
    };
    const service = new AuthService(prisma as never, {} as never, {} as never);

    await expect(service.session('missing')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
