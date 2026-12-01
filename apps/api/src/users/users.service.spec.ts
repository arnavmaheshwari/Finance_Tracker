import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PasswordService } from '../auth/password.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  it('blocks a non-admin from accessing user administration', async () => {
    const prisma = {
      user: { count: async () => 1 },
    };
    const service = new UsersService(prisma as never, new PasswordService());

    await expect(
      service.create(
        { sub: 'user-1', role: 'USER' },
        {
          name: 'Other',
          email: 'other@example.com',
          temporaryPassword: 'StrongPassword123',
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lists users for administrators', async () => {
    const prisma = {
      user: {
        findMany: vi.fn(async () => [{ id: 'user-1', name: 'Admin' }]),
      },
    };
    const service = new UsersService(prisma as never, new PasswordService());

    await expect(
      service.list({ sub: 'admin', role: 'ADMIN' }),
    ).resolves.toEqual([{ id: 'user-1', name: 'Admin' }]);
  });

  it('deactivates another user and revokes refresh sessions', async () => {
    const prisma = {
      refreshSession: { updateMany: vi.fn(async () => ({ count: 1 })) },
      user: { update: vi.fn(async () => ({ id: 'user-2', isActive: false })) },
    };
    const service = new UsersService(prisma as never, new PasswordService());

    await expect(
      service.deactivate({ sub: 'admin', role: 'ADMIN' }, 'user-2'),
    ).resolves.toEqual({ id: 'user-2', isActive: false });
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { isActive: false, tokenVersion: { increment: 1 } },
      }),
    );
  });
});
