import { BadRequestException, Injectable } from '@nestjs/common';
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

  trackedSources(userId: string) {
    return this.prisma.paymentSource.findMany({
      where: {
        userId,
        deletedAt: null,
        type: { notIn: ['UPI', 'DEBIT_CARD', 'BANK_TRANSFER'] },
      },
      orderBy: { name: 'asc' },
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
      toAccountId?: string;
      toPaymentSourceId?: string;
      amount: number;
      description: string;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (Boolean(input.toAccountId) === Boolean(input.toPaymentSourceId)) {
        throw new BadRequestException(
          'Choose exactly one transfer destination',
        );
      }
      const from = await tx.savingsAccount.findFirst({
        where: { id: input.fromAccountId, userId, deletedAt: null },
      });
      if (!from) throw new BadRequestException('Source account not found');
      const amount = new Prisma.Decimal(input.amount);

      let toAccountId: string | null = null;
      let toPaymentSourceId: string | null = null;
      if (input.toAccountId) {
        const to = await tx.savingsAccount.findFirst({
          where: { id: input.toAccountId, userId, deletedAt: null },
        });
        if (!to) throw new BadRequestException('Destination account not found');
        if (from.id === to.id)
          throw new BadRequestException('Source and destination must differ');
        toAccountId = to.id;
        await tx.savingsAccount.update({
          where: { id: to.id },
          data: {
            currentBalance: {
              increment: new Prisma.Decimal(input.amount),
            },
          },
        });
      } else {
        const card = await tx.paymentSource.findFirst({
          where: {
            id: input.toPaymentSourceId,
            userId,
            type: 'CREDIT_CARD',
            deletedAt: null,
          },
        });
        if (!card)
          throw new BadRequestException('Credit card source not found');
        toPaymentSourceId = card.id;
        const repayment = await tx.paymentSource.updateMany({
          where: {
            id: card.id,
            userId,
            deletedAt: null,
            currentBalance: { gte: amount },
          },
          data: {
            currentBalance: { decrement: amount },
          },
        });
        if (repayment.count === 0) {
          throw new BadRequestException(
            'Repayment cannot exceed the card balance owed',
          );
        }
      }

      const withdrawal = await tx.savingsAccount.updateMany({
        where: {
          id: from.id,
          userId,
          deletedAt: null,
          currentBalance: { gte: amount },
        },
        data: {
          currentBalance: { decrement: amount },
        },
      });
      if (withdrawal.count === 0)
        throw new BadRequestException('Insufficient funds');
      return tx.accountTransfer.create({
        data: {
          userId,
          fromAccountId: from.id,
          toAccountId,
          toPaymentSourceId,
          amount: input.amount,
          date: new Date(),
          description: input.description.trim(),
        },
      });
    });
  }
}
