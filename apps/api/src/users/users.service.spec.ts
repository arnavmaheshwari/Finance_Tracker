import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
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
});
