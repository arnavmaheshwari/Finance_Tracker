import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MyMoneyRepository {
  constructor(private readonly prisma: PrismaService) {}

  funds(userId: string) {
    return this.prisma.mutualFund.findMany({
      where: { userId, deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  deposits(userId: string) {
    return this.prisma.fixedDeposit.findMany({
      where: { userId, deletedAt: null },
      orderBy: { maturityDate: 'asc' },
    });
  }

  accounts(userId: string) {
    return this.prisma.savingsAccount.findMany({
      where: { userId, deletedAt: null },
      orderBy: { bank: 'asc' },
    });
  }

  createFund(userId: string, data: Record<string, unknown>) {
    return this.prisma.mutualFund.create({
      data: { ...(data as Prisma.MutualFundUncheckedCreateInput), userId },
    });
  }

  createDeposit(userId: string, data: Record<string, unknown>) {
    return this.prisma.fixedDeposit.create({
      data: { ...(data as Prisma.FixedDepositUncheckedCreateInput), userId },
    });
  }

  createAccount(userId: string, data: Record<string, unknown>) {
    return this.prisma.savingsAccount.create({
      data: { ...(data as Prisma.SavingsAccountUncheckedCreateInput), userId },
    });
  }

  async transfer(
    userId: string,
    input: {
      fromAccountId: string;
      toAccountId: string;
      amount: number;
      description?: string;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const from = await tx.savingsAccount.findFirst({
        where: { id: input.fromAccountId, userId, deletedAt: null },
      });
      const to = await tx.savingsAccount.findFirst({
        where: { id: input.toAccountId, userId, deletedAt: null },
      });
      if (!from || !to) throw new Error('Account not found');
      if (from.id === to.id)
        throw new Error('Source and destination must differ');
      if (Number(from.currentBalance) < input.amount) {
        throw new Error('Insufficient funds');
      }

      await tx.savingsAccount.update({
        where: { id: from.id },
        data: {
          currentBalance: new Prisma.Decimal(
            Number(from.currentBalance) - input.amount,
          ),
        },
      });
      await tx.savingsAccount.update({
        where: { id: to.id },
        data: {
          currentBalance: new Prisma.Decimal(
            Number(to.currentBalance) + input.amount,
          ),
        },
      });
      return tx.accountTransfer.create({
        data: {
          userId,
          fromAccountId: from.id,
          toAccountId: to.id,
          amount: input.amount,
          date: new Date(),
          description: input.description?.trim() || null,
        },
      });
    });
  }
}
