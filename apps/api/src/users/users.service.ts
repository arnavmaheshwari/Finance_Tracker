import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PasswordService } from '../auth/password.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
  ) {}

  private assertAdmin(actor: { sub: string; role: 'ADMIN' | 'USER' }) {
    if (actor.role !== 'ADMIN')
      throw new ForbiddenException('Admin access required');
  }

  async list(actor: { sub: string; role: 'ADMIN' | 'USER' }) {
    this.assertAdmin(actor);
    return this.prisma.user.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  async create(
    actor: { sub: string; role: 'ADMIN' | 'USER' },
    input: { name: string; email: string; temporaryPassword: string },
  ) {
    this.assertAdmin(actor);
    if (!this.passwords.validatePolicy(input.temporaryPassword)) {
      throw new BadRequestException(
        'Temporary password must be at least 12 characters and include lowercase, uppercase, and a number',
      );
    }
    const count = await this.prisma.user.count({ where: { deletedAt: null } });
    if (count >= 4)
      throw new BadRequestException('A maximum of 4 users is supported');

    const passwordHash = await this.passwords.hash(input.temporaryPassword);
    return this.prisma.user.create({
      data: {
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        passwordHash,
        role: 'USER',
        mustChangePassword: true,
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
  }

  async deactivate(
    actor: { sub: string; role: 'ADMIN' | 'USER' },
    userId: string,
  ) {
    this.assertAdmin(actor);
    if (actor.sub === userId)
      throw new BadRequestException('Cannot deactivate yourself');
    await this.prisma.refreshSession.updateMany({
      where: { userId, deletedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return this.prisma.user.update({
      where: { id: userId },
      data: { isActive: false, tokenVersion: { increment: 1 } },
      select: { id: true, name: true, email: true, isActive: true },
    });
  }

  async resetPassword(
    actor: { sub: string; role: 'ADMIN' | 'USER' },
    userId: string,
    temporaryPassword: string,
  ) {
    this.assertAdmin(actor);
    if (!this.passwords.validatePolicy(temporaryPassword)) {
      throw new BadRequestException(
        'Temporary password must be at least 12 characters and include lowercase, uppercase, and a number',
      );
    }
    await this.prisma.refreshSession.updateMany({
      where: { userId, deletedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await this.passwords.hash(temporaryPassword),
        mustChangePassword: true,
        tokenVersion: { increment: 1 },
      },
      select: { id: true, name: true, email: true, mustChangePassword: true },
    });
  }
}
