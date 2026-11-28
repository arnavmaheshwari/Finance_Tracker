import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface TransactionFilters {
  category?: string;
  subCategory?: string;
  paymentSourceId?: string;
  type?: 'DEBIT' | 'CREDIT';
  from?: string;
  to?: string;
  minAmount?: number;
  maxAmount?: number;
  search?: string;
}

@Injectable()
export class TransactionRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string, filters: TransactionFilters) {
    const where: Prisma.TransactionWhereInput = {
      userId,
      deletedAt: null,
    };
    if (filters.category) where.category = filters.category;
    if (filters.subCategory) where.subCategory = filters.subCategory;
    if (filters.paymentSourceId)
      where.paymentSourceId = filters.paymentSourceId;
    if (filters.type) where.type = filters.type;
    if (filters.from || filters.to) {
      where.date = {
        ...(filters.from ? { gte: new Date(filters.from) } : {}),
        ...(filters.to ? { lte: new Date(filters.to) } : {}),
      };
    }
    if (filters.minAmount !== undefined || filters.maxAmount !== undefined) {
      where.amount = {
        ...(filters.minAmount !== undefined
          ? { gte: new Prisma.Decimal(filters.minAmount) }
          : {}),
        ...(filters.maxAmount !== undefined
          ? { lte: new Prisma.Decimal(filters.maxAmount) }
          : {}),
      };
    }
    if (filters.search) {
      where.OR = [
        { note: { contains: filters.search } },
        { subCategory: { contains: filters.search } },
        { tags: { contains: filters.search } },
      ];
    }
    return this.prisma.transaction.findMany({
      where,
      include: { paymentSource: true, account: true },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  findById(userId: string, id: string) {
    return this.prisma.transaction.findFirst({
      where: { id, userId, deletedAt: null },
      include: { paymentSource: true, account: true },
    });
  }

  async create(userId: string, input: Record<string, unknown>) {
    return this.prisma.$transaction(async (tx) => {
      await this.applyBalance(tx, userId, input as BalanceTransaction, 1);
      return tx.transaction.create({
        data: {
          ...(input as Prisma.TransactionUncheckedCreateInput),
          userId,
          balanceApplied: true,
        },
        include: { paymentSource: true, account: true },
      });
    });
  }

  async createMany(userId: string, inputs: Record<string, unknown>[]) {
    return this.prisma.$transaction(async (tx) => {
      for (const input of inputs) {
        await this.applyBalance(tx, userId, input as BalanceTransaction, 1);
      }
      return tx.transaction.createMany({
        data: inputs.map((input) => ({
          ...(input as Prisma.TransactionUncheckedCreateInput),
          userId,
          balanceApplied: true,
        })),
      });
    });
  }

  async update(userId: string, id: string, input: Record<string, unknown>) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!existing) throw new BadRequestException('Transaction not found');
      if (existing.balanceApplied) {
        await this.applyBalance(
          tx,
          userId,
          {
            amount: existing.amount,
            type: existing.type as 'DEBIT' | 'CREDIT',
            paymentSourceId: existing.paymentSourceId,
            accountId: existing.accountId,
          },
          -1,
        );
        await this.applyBalance(tx, userId, input as BalanceTransaction, 1);
      }
      return tx.transaction.update({
        where: { id },
        data: {
          ...(input as Prisma.TransactionUncheckedUpdateInput),
          balanceApplied: existing.balanceApplied,
        },
        include: { paymentSource: true, account: true },
      });
    });
  }

  async softDelete(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!existing) throw new BadRequestException('Transaction not found');
      if (existing.balanceApplied) {
        await this.applyBalance(
          tx,
          userId,
          {
            amount: existing.amount,
            type: existing.type as 'DEBIT' | 'CREDIT',
            paymentSourceId: existing.paymentSourceId,
            accountId: existing.accountId,
          },
          -1,
        );
      }
      return tx.transaction.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
  }

  private async applyBalance(
    tx: Prisma.TransactionClient,
    userId: string,
    input: BalanceTransaction,
    direction: 1 | -1,
  ) {
    const source = await tx.paymentSource.findFirst({
      where: {
        id: input.paymentSourceId,
        userId,
        ...(direction === 1 ? { deletedAt: null } : {}),
      },
    });
    if (!source) throw new BadRequestException('Payment source not found');

    const amount = new Prisma.Decimal(input.amount);
    const bankBacked = ['UPI', 'DEBIT_CARD', 'BANK_TRANSFER'].includes(
      source.type,
    );
    if (bankBacked) {
      if (!input.accountId) {
        if (direction === -1) return;
        throw new BadRequestException(
          'Select the bank account used for this payment source',
        );
      }
      const account = await tx.savingsAccount.findFirst({
        where: { id: input.accountId, userId, deletedAt: null },
      });
      if (!account) throw new BadRequestException('Bank account not found');
      const amountDirection = input.type === 'DEBIT' ? -1 : 1;
      const delta = amount.mul(amountDirection * direction);
      if (direction === 1 && amountDirection < 0) {
        const withdrawal = await tx.savingsAccount.updateMany({
          where: {
            id: account.id,
            userId,
            deletedAt: null,
            currentBalance: { gte: amount },
          },
          data: { currentBalance: { decrement: amount } },
        });
        if (withdrawal.count === 0) {
          throw new BadRequestException(
            'Insufficient funds in the selected bank account',
          );
        }
        return;
      }
      await tx.savingsAccount.update({
        where: { id: account.id },
        data: { currentBalance: { increment: delta } },
      });
      return;
    }

    const balanceDirection =
      source.type === 'CREDIT_CARD'
        ? input.type === 'DEBIT'
          ? 1
          : -1
        : input.type === 'DEBIT'
          ? -1
          : 1;
    const delta = balanceDirection * direction;
    if (
      direction === 1 &&
      source.type !== 'CREDIT_CARD' &&
      input.type === 'DEBIT'
    ) {
      const result = await tx.paymentSource.updateMany({
        where: {
          id: source.id,
          userId,
          deletedAt: null,
          currentBalance: { gte: amount },
        },
        data: { currentBalance: { decrement: amount } },
      });
      if (result.count === 0) {
        throw new BadRequestException(
          `Insufficient balance in ${source.name}. Update its balance in Settings first.`,
        );
      }
      return;
    }

    await tx.paymentSource.update({
      where: { id: source.id },
      data: {
        currentBalance:
          delta > 0 ? { increment: amount } : { decrement: amount },
      },
    });
  }
}

type BalanceTransaction = {
  amount: number | Prisma.Decimal;
  type: 'DEBIT' | 'CREDIT';
  paymentSourceId: string;
  accountId?: string | null;
};
