import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
  ) {}

  async status() {
    const count = await this.prisma.user.count({
      where: { deletedAt: null },
    });
    return { needsSetup: count === 0 };
  }

  async session(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      select: {
        id: true,
        email: true,
        role: true,
        mustChangePassword: true,
      },
    });
    if (!user) throw new UnauthorizedException();
    return {
      ...user,
      role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
    };
  }

  async setupAdmin(input: { name: string; email: string; password: string }) {
    if (!this.passwords.validatePolicy(input.password)) {
      throw new BadRequestException(
        'Password must be at least 12 characters and include lowercase, uppercase, and a number',
      );
    }

    const passwordHash = await this.passwords.hash(input.password);
    const user = await this.prisma
      .$transaction(
        async (transaction) => {
          const existing = await transaction.user.count({
            where: { deletedAt: null },
          });
          if (existing > 0) {
            throw new ConflictException('Setup is already complete');
          }
          return transaction.user.create({
            data: {
              name: input.name.trim(),
              email: input.email.trim().toLowerCase(),
              passwordHash,
              role: 'ADMIN',
            },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 10_000,
        },
      )
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034'
        ) {
          throw new ConflictException('Setup is already complete');
        }
        throw error;
      });
    return this.issueSession(
      user.id,
      user.email,
      'ADMIN',
      false,
      false,
      user.tokenVersion,
    );
  }

  async login(input: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }) {
    const user = await this.prisma.user.findFirst({
      where: { email: input.email.trim().toLowerCase(), deletedAt: null },
    });
    if (!user || !user.isActive)
      throw new UnauthorizedException('Invalid credentials');
    if (!(await this.passwords.verify(input.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    return this.issueSession(
      user.id,
      user.email,
      user.role === 'ADMIN' ? 'ADMIN' : 'USER',
      input.rememberMe === true,
      user.mustChangePassword,
      user.tokenVersion,
    );
  }

  async refresh(refreshToken: string) {
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const session = await this.prisma.refreshSession.findFirst({
      where: {
        tokenHash,
        deletedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });
    if (!session || !session.user.isActive) {
      throw new UnauthorizedException('Refresh session is invalid');
    }

    await this.prisma.refreshSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });
    return this.issueSession(
      session.user.id,
      session.user.email,
      session.user.role === 'ADMIN' ? 'ADMIN' : 'USER',
      session.rememberMe,
      session.user.mustChangePassword,
      session.user.tokenVersion,
    );
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
      await this.prisma.refreshSession.updateMany({
        where: { userId, tokenHash, deletedAt: null },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.refreshSession.updateMany({
        where: { userId, deletedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  async changePassword(
    userId: string,
    input: { currentPassword: string; newPassword: string },
  ) {
    if (!this.passwords.validatePolicy(input.newPassword)) {
      throw new BadRequestException(
        'Password must be at least 12 characters and include lowercase, uppercase, and a number',
      );
    }
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
    });
    if (!user) throw new UnauthorizedException();
    if (
      !(await this.passwords.verify(input.currentPassword, user.passwordHash))
    ) {
      throw new ForbiddenException('Current password is incorrect');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await this.passwords.hash(input.newPassword),
        mustChangePassword: false,
        tokenVersion: { increment: 1 },
      },
    });
    await this.prisma.refreshSession.updateMany({
      where: { userId, deletedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  }

  private async issueSession(
    userId: string,
    email: string,
    role: 'ADMIN' | 'USER',
    rememberMe: boolean,
    mustChangePassword = false,
    tokenVersion = 0,
  ) {
    const accessToken = await this.jwt.signAsync(
      {
        sub: userId,
        email,
        role,
        type: 'access',
        mustChangePassword,
        tokenVersion,
      },
      {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: this.ttlSeconds(process.env.JWT_ACCESS_TTL),
      },
    );
    const refreshToken = randomBytes(48).toString('hex');
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const ttlDays = rememberMe ? 30 : 1;

    await this.prisma.refreshSession.create({
      data: {
        userId,
        tokenHash,
        rememberMe,
        expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
      },
    });

    return {
      accessToken,
      refreshToken,
      mustChangePassword,
      user: { id: userId, email, role },
    };
  }

  private ttlSeconds(value?: string) {
    if (!value) return 15 * 60;
    const match = /^(\d+)([smhd])$/i.exec(value);
    if (!match) return 15 * 60;
    const amount = Number(match[1]);
    const multipliers: Record<string, number> = {
      s: 1,
      m: 60,
      h: 60 * 60,
      d: 24 * 60 * 60,
    };
    return amount * multipliers[match[2].toLowerCase()];
  }
}
