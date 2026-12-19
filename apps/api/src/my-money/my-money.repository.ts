import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MyMoneyRepository {
  constructor(private readonly prisma: PrismaService) {}

  async myMoneyLayout(userId: string) {
    return this.prisma.myMoneyLayout.findUnique({ where: { userId } });
  }

  saveMyMoneyLayout(userId: string, panelOrder: string[]) {
    return this.prisma.myMoneyLayout.upsert({
      where: { userId },
      create: { userId, panelOrder: JSON.stringify(panelOrder) },
      update: { panelOrder: JSON.stringify(panelOrder) },
    });
  }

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
      include: {
        closureAccount: {
          select: { id: true, bank: true, nickname: true },
        },
      },
    });
  }

  otherAssets(userId: string) {
    return this.prisma.otherAsset.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
  }

  insurancePolicies(userId: string) {
    return this.prisma.insurancePolicy.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ maturityDate: 'asc' }, { name: 'asc' }],
    });
  }

  createInsurancePolicy(
    userId: string,
    data: Omit<Prisma.InsurancePolicyUncheckedCreateInput, 'userId'>,
  ) {
    return this.prisma.insurancePolicy.create({ data: { ...data, userId } });
  }

  async updateInsurancePolicy(
    userId: string,
    id: string,
    data: Prisma.InsurancePolicyUpdateManyMutationInput,
  ) {
    const updated = await this.prisma.insurancePolicy.updateMany({
      where: { id, userId, deletedAt: null },
      data,
    });
    if (updated.count === 0)
      throw new BadRequestException('Insurance policy not found');
    const policy = await this.prisma.insurancePolicy.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!policy) throw new BadRequestException('Insurance policy not found');
    return policy;
  }

  async deleteInsurancePolicy(userId: string, id: string) {
    const deleted = await this.prisma.insurancePolicy.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (deleted.count === 0)
      throw new BadRequestException('Insurance policy not found');
    return { success: true };
  }

  createOtherAsset(
    userId: string,
    data: Omit<Prisma.OtherAssetUncheckedCreateInput, 'userId'>,
  ) {
    return this.prisma.otherAsset.create({ data: { ...data, userId } });
  }

  async updateOtherAsset(
    userId: string,
    id: string,
    data: Prisma.OtherAssetUpdateManyMutationInput,
  ) {
    const updated = await this.prisma.otherAsset.updateMany({
      where: { id, userId, deletedAt: null },
      data,
    });
    if (updated.count === 0)
      throw new BadRequestException('Other asset not found');
    const asset = await this.prisma.otherAsset.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!asset) throw new BadRequestException('Other asset not found');
    return asset;
  }

  async deleteOtherAsset(userId: string, id: string) {
    const deleted = await this.prisma.otherAsset.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (deleted.count === 0)
      throw new BadRequestException('Other asset not found');
    return { success: true };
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

  async findFund(userId: string, id: string) {
    return this.prisma.mutualFund.findFirst({
      where: { id, userId, deletedAt: null },
    });
  }

  async updateFund(
    userId: string,
    id: string,
    data: Prisma.MutualFundUpdateManyMutationInput,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.mutualFund.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!existing) throw new BadRequestException('Mutual fund not found');

      const nextSchemeCode =
        typeof data.schemeCode === 'string' || data.schemeCode === null
          ? data.schemeCode
          : existing.schemeCode;
      const schemeChanged =
        data.schemeCode !== undefined && nextSchemeCode !== existing.schemeCode;
      const updated = await tx.mutualFund.updateMany({
        where: { id, userId, deletedAt: null },
        data: schemeChanged
          ? {
              ...data,
              lastNav: null,
              lastNavDate: null,
              navSyncedAt: null,
              historySyncedAt: null,
            }
          : data,
      });
      if (updated.count === 0)
        throw new BadRequestException('Mutual fund not found');

      if (schemeChanged) {
        await tx.mutualFundNavHistory.deleteMany({
          where: { userId, fundId: id },
        });
      }

      const fund = await tx.mutualFund.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!fund) throw new BadRequestException('Mutual fund not found');
      return fund;
    });
  }

  async deleteFund(userId: string, id: string) {
    const deleted = await this.prisma.mutualFund.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (deleted.count === 0)
      throw new BadRequestException('Mutual fund not found');
    return { success: true };
  }

  async saveFundNav(
    userId: string,
    id: string,
    input: {
      schemeCode: string;
      nav: number;
      navDate: Date;
      syncedAt: Date;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.mutualFund.updateMany({
        where: {
          id,
          userId,
          deletedAt: null,
          schemeCode: input.schemeCode,
        },
        data: {
          lastNav: input.nav,
          lastNavDate: input.navDate,
          navSyncedAt: input.syncedAt,
        },
      });
      if (updated.count === 0)
        throw new BadRequestException('Mutual fund not found');

      await tx.mutualFundNavHistory.upsert({
        where: {
          fundId_navDate: { fundId: id, navDate: input.navDate },
        },
        create: {
          userId,
          fundId: id,
          nav: input.nav,
          navDate: input.navDate,
          syncedAt: input.syncedAt,
        },
        update: { nav: input.nav, syncedAt: input.syncedAt },
      });
    });
  }

  fundNavHistory(userId: string, fundId: string) {
    return this.prisma.mutualFundNavHistory.findMany({
      where: { userId, fundId },
      orderBy: { navDate: 'asc' },
    });
  }

  async replaceFundNavHistory(
    userId: string,
    fundId: string,
    schemeCode: string,
    entries: Array<{ nav: number; navDate: Date }>,
    syncedAt: Date,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const fund = await tx.mutualFund.findFirst({
        where: {
          id: fundId,
          userId,
          schemeCode,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!fund) throw new BadRequestException('Mutual fund not found');

      await tx.mutualFundNavHistory.deleteMany({
        where: { userId, fundId },
      });
      await tx.mutualFundNavHistory.createMany({
        data: entries.map((entry) => ({
          userId,
          fundId,
          nav: entry.nav,
          navDate: entry.navDate,
          syncedAt,
        })),
      });
      const updated = await tx.mutualFund.updateMany({
        where: { id: fundId, userId, schemeCode, deletedAt: null },
        data: { historySyncedAt: syncedAt },
      });
      if (updated.count === 0)
        throw new BadRequestException('Mutual fund not found');
    });
  }

  createDeposit(userId: string, data: Record<string, unknown>) {
    return this.prisma.fixedDeposit.create({
      data: { ...(data as Prisma.FixedDepositUncheckedCreateInput), userId },
    });
  }

  findDeposit(userId: string, id: string) {
    return this.prisma.fixedDeposit.findFirst({
      where: { id, userId, deletedAt: null },
    });
  }

  async updateDeposit(
    userId: string,
    id: string,
    data: Record<string, unknown>,
  ) {
    const updated = await this.prisma.fixedDeposit.updateMany({
      where: { id, userId, closed: false, deletedAt: null },
      data: data as Prisma.FixedDepositUpdateManyMutationInput,
    });
    if (updated.count === 0)
      throw new BadRequestException('Fixed deposit not found');
    const deposit = await this.prisma.fixedDeposit.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!deposit) throw new BadRequestException('Fixed deposit not found');
    return deposit;
  }

  async closeDeposit(
    userId: string,
    id: string,
    input: { accountId: string; payoutAmount: number },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const deposit = await tx.fixedDeposit.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!deposit) throw new BadRequestException('Fixed deposit not found');
      if (deposit.closed)
        throw new BadRequestException('Fixed deposit is already closed');

      const account = await tx.savingsAccount.findFirst({
        where: {
          id: input.accountId,
          userId,
          deletedAt: null,
        },
      });
      if (!account)
        throw new BadRequestException('Receiving account not found');

      await tx.savingsAccount.update({
        where: { id: account.id },
        data: {
          currentBalance: {
            increment: new Prisma.Decimal(input.payoutAmount),
          },
        },
      });
      const updated = await tx.fixedDeposit.updateMany({
        where: { id, userId, closed: false, deletedAt: null },
        data: {
          closed: true,
          closedAt: new Date(),
          closureAmount: new Prisma.Decimal(input.payoutAmount),
          closureAccountId: account.id,
        },
      });
      if (updated.count === 0)
        throw new BadRequestException('Fixed deposit is already closed');

      const closedDeposit = await tx.fixedDeposit.findFirst({
        where: { id, userId, deletedAt: null },
        include: {
          closureAccount: {
            select: { id: true, bank: true, nickname: true },
          },
        },
      });
      if (!closedDeposit)
        throw new BadRequestException('Fixed deposit not found');
      return closedDeposit;
    });
  }

  createAccount(userId: string, data: Record<string, unknown>) {
    return this.prisma.savingsAccount.create({
      data: { ...(data as Prisma.SavingsAccountUncheckedCreateInput), userId },
    });
  }

  async updateAccount(
    userId: string,
    id: string,
    data: Prisma.SavingsAccountUpdateManyMutationInput,
  ) {
    const updated = await this.prisma.savingsAccount.updateMany({
      where: { id, userId, deletedAt: null },
      data,
    });
    if (updated.count === 0)
      throw new BadRequestException('Savings account not found');
    const account = await this.prisma.savingsAccount.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!account) throw new BadRequestException('Savings account not found');
    return account;
  }

  async deleteAccount(userId: string, id: string) {
    const deleted = await this.prisma.savingsAccount.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (deleted.count === 0)
      throw new BadRequestException('Savings account not found');
    return { success: true };
  }

  transferHistory(userId: string) {
    return this.prisma.accountTransfer.findMany({
      where: { userId },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: {
        fromAccount: {
          select: { id: true, bank: true, nickname: true },
        },
        toAccount: {
          select: { id: true, bank: true, nickname: true },
        },
        toPaymentSource: {
          select: { id: true, name: true },
        },
      },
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

  async updateTransfer(
    userId: string,
    id: string,
    input: {
      fromAccountId: string;
      toAccountId: string;
      amount: number;
      description: string;
    },
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const existing = await tx.accountTransfer.findFirst({
          where: { id, userId, deletedAt: null },
        });
        if (!existing) throw new BadRequestException('Transfer not found');
        if (!existing.toAccountId || existing.toPaymentSourceId) {
          throw new BadRequestException(
            'Only savings-account transfers can be edited',
          );
        }
        if (input.fromAccountId === input.toAccountId) {
          throw new BadRequestException('Source and destination must differ');
        }

        const accountIds = new Set([
          existing.fromAccountId,
          existing.toAccountId,
          input.fromAccountId,
          input.toAccountId,
        ]);
        const accounts = await tx.savingsAccount.findMany({
          where: {
            id: { in: [...accountIds] },
            userId,
            deletedAt: null,
          },
          select: { id: true },
        });
        if (accounts.length !== accountIds.size) {
          throw new BadRequestException(
            'An account linked to this transfer was not found',
          );
        }

        const oldAmount = new Prisma.Decimal(existing.amount);
        const newAmount = new Prisma.Decimal(input.amount);
        const deltas = new Map<string, Prisma.Decimal>();
        const addDelta = (accountId: string, delta: Prisma.Decimal) => {
          deltas.set(
            accountId,
            (deltas.get(accountId) || new Prisma.Decimal(0)).plus(delta),
          );
        };
        addDelta(existing.fromAccountId, oldAmount);
        addDelta(existing.toAccountId, oldAmount.negated());
        addDelta(input.fromAccountId, newAmount.negated());
        addDelta(input.toAccountId, newAmount);

        for (const [accountId, delta] of deltas) {
          if (delta.isZero()) continue;
          const adjustment = delta.isNegative()
            ? await tx.savingsAccount.updateMany({
                where: {
                  id: accountId,
                  userId,
                  deletedAt: null,
                  currentBalance: { gte: delta.abs() },
                },
                data: { currentBalance: { decrement: delta.abs() } },
              })
            : await tx.savingsAccount.updateMany({
                where: { id: accountId, userId, deletedAt: null },
                data: { currentBalance: { increment: delta } },
              });
          if (adjustment.count === 0) {
            throw new BadRequestException(
              delta.isNegative()
                ? 'Insufficient balance to edit this transfer'
                : 'An account linked to this transfer was not found',
            );
          }
        }

        const updated = await tx.accountTransfer.updateMany({
          where: { id, userId, deletedAt: null },
          data: {
            fromAccountId: input.fromAccountId,
            toAccountId: input.toAccountId,
            amount: newAmount,
            description: input.description.trim(),
          },
        });
        if (updated.count === 0)
          throw new BadRequestException('Transfer not found');

        return tx.accountTransfer.findFirst({
          where: { id, userId },
          include: {
            fromAccount: {
              select: { id: true, bank: true, nickname: true },
            },
            toAccount: {
              select: { id: true, bank: true, nickname: true },
            },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async cancelTransfer(userId: string, id: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const transfer = await tx.accountTransfer.findFirst({
          where: { id, userId, deletedAt: null },
        });
        if (!transfer) throw new BadRequestException('Transfer not found');
        if (!transfer.toAccountId || transfer.toPaymentSourceId) {
          throw new BadRequestException(
            'Only savings-account transfers can be cancelled',
          );
        }

        const debit = await tx.savingsAccount.updateMany({
          where: {
            id: transfer.toAccountId,
            userId,
            deletedAt: null,
            currentBalance: { gte: transfer.amount },
          },
          data: { currentBalance: { decrement: transfer.amount } },
        });
        if (debit.count === 0) {
          throw new BadRequestException(
            'Cannot cancel: the destination account does not have enough balance',
          );
        }

        const credit = await tx.savingsAccount.updateMany({
          where: {
            id: transfer.fromAccountId,
            userId,
            deletedAt: null,
          },
          data: { currentBalance: { increment: transfer.amount } },
        });
        if (credit.count === 0) {
          throw new BadRequestException(
            'An account linked to this transfer was not found',
          );
        }

        const cancelled = await tx.accountTransfer.updateMany({
          where: { id, userId, deletedAt: null },
          data: { deletedAt: new Date() },
        });
        if (cancelled.count === 0)
          throw new BadRequestException('Transfer not found');

        return tx.accountTransfer.findFirst({
          where: { id, userId },
          include: {
            fromAccount: {
              select: { id: true, bank: true, nickname: true },
            },
            toAccount: {
              select: { id: true, bank: true, nickname: true },
            },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
