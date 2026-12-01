import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  it('rejects access tokens issued before a password or account security change', async () => {
    const originalSecret = process.env.JWT_ACCESS_SECRET;
    process.env.JWT_ACCESS_SECRET = 'test-secret';
    try {
      const prisma = {
        user: {
          findFirst: vi.fn(async () => ({ tokenVersion: 3 })),
        },
      };
      const strategy = new JwtStrategy(prisma as never);

      await expect(
        strategy.validate({
          sub: 'user-1',
          email: 'user@example.local',
          role: 'USER',
          type: 'access',
          tokenVersion: 2,
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.user.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'user-1',
            isActive: true,
            deletedAt: null,
          }),
        }),
      );
    } finally {
      if (originalSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
      else process.env.JWT_ACCESS_SECRET = originalSecret;
    }
  });
});
