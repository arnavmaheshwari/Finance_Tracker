import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';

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
