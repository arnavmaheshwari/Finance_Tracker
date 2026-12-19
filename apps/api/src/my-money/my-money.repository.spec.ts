import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { MyMoneyRepository } from './my-money.repository';

describe('MyMoneyRepository insurance policies', () => {
  it('creates policies for the authenticated user', async () => {
    const policy = { id: 'policy-1', userId: 'user-a' };
    const prisma = {
      insurancePolicy: {
        create: vi.fn(async () => policy),
      },
    };
    const repository = new MyMoneyRepository(prisma as never);

    await expect(
      repository.createInsurancePolicy('user-a', {
        name: 'Term life',
        institution: 'Example Life',
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        maturityDate: new Date('2046-01-01T00:00:00.000Z'),
        sumInsured: 2500000,
      }),
    ).resolves.toBe(policy);
    expect(prisma.insurancePolicy.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-a',
        name: 'Term life',
      }),
    });
  });

  it('soft-deletes only active policies belonging to the user', async () => {
    const prisma = {
      insurancePolicy: {
        updateMany: vi
          .fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
      },
    };
    const repository = new MyMoneyRepository(prisma as never);

    await expect(
      repository.deleteInsurancePolicy('user-a', 'policy-1'),
    ).resolves.toEqual({ success: true });
    expect(prisma.insurancePolicy.updateMany).toHaveBeenCalledWith({
      where: { id: 'policy-1', userId: 'user-a', deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });
    await expect(
      repository.deleteInsurancePolicy('user-a', 'other-users-policy'),
    ).rejects.toThrow('Insurance policy not found');
  });
});

describe('MyMoneyRepository savings account management', () => {
  it('updates only the active savings account owned by the user', async () => {
    const account = { id: 'account-1', bank: 'ICICI Bank' };
    const prisma = {
      savingsAccount: {
        updateMany: vi.fn(async () => ({ count: 1 })),
        findFirst: vi.fn(async () => account),
      },
    };
    const repository = new MyMoneyRepository(prisma as never);

    await expect(
      repository.updateAccount('user-a', 'account-1', {
        bank: 'ICICI Bank',
        nickname: 'Daily',
        currentBalance: 1200,
        minimumBalance: 500,
      }),
    ).resolves.toBe(account);
    expect(prisma.savingsAccount.updateMany).toHaveBeenCalledWith({
      where: { id: 'account-1', userId: 'user-a', deletedAt: null },
      data: {
        bank: 'ICICI Bank',
        nickname: 'Daily',
        currentBalance: 1200,
        minimumBalance: 500,
      },
    });
  });

  it('soft-deletes the account and reports missing or unowned accounts', async () => {
    const prisma = {
      savingsAccount: {
        updateMany: vi
          .fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
      },
    };
    const repository = new MyMoneyRepository(prisma as never);

    await expect(
      repository.deleteAccount('user-a', 'account-1'),
    ).resolves.toEqual({ success: true });
    expect(prisma.savingsAccount.updateMany).toHaveBeenCalledWith({
      where: { id: 'account-1', userId: 'user-a', deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });
    await expect(
      repository.deleteAccount('user-a', 'other-users-account'),
    ).rejects.toThrow('Savings account not found');
  });
});

describe('MyMoneyRepository mutual fund removal', () => {
  it('soft-deletes only the active fund owned by the requesting user', async () => {
    const prisma = {
      mutualFund: {
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
    };
    const repository = new MyMoneyRepository(prisma as never);

    await expect(repository.deleteFund('user-a', 'fund-1')).resolves.toEqual({
      success: true,
    });
    expect(prisma.mutualFund.updateMany).toHaveBeenCalledWith({
      where: { id: 'fund-1', userId: 'user-a', deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });
  });

  it('reports when the fund is missing or is not owned by the user', async () => {
    const prisma = {
      mutualFund: {
        updateMany: vi.fn(async () => ({ count: 0 })),
      },
    };
    const repository = new MyMoneyRepository(prisma as never);

    await expect(repository.deleteFund('user-a', 'fund-1')).rejects.toThrow(
      'Mutual fund not found',
    );
  });
});

describe('MyMoneyRepository transfer corrections', () => {
  it('adjusts affected balances by the net change when editing a transfer', async () => {
    const existing = {
      id: 'transfer-1',
      fromAccountId: 'account-a',
      toAccountId: 'account-b',
      toPaymentSourceId: null,
      amount: new Prisma.Decimal(100),
    };
    const tx = {
      accountTransfer: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce(existing)
          .mockResolvedValueOnce({ ...existing, toAccountId: 'account-c' }),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
      savingsAccount: {
        findMany: vi.fn(async () => [
          { id: 'account-a' },
          { id: 'account-b' },
          { id: 'account-c' },
        ]),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
    };
    const prisma = {
      $transaction: vi.fn(
        async (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    };
    const repository = new MyMoneyRepository(prisma as never);

    await repository.updateTransfer('user-a', 'transfer-1', {
      fromAccountId: 'account-a',
      toAccountId: 'account-c',
      amount: 120,
      description: 'Corrected',
    });

    expect(tx.savingsAccount.updateMany.mock.calls).toEqual([
      [
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'account-a',
            currentBalance: { gte: new Prisma.Decimal(20) },
          }),
          data: { currentBalance: { decrement: new Prisma.Decimal(20) } },
        }),
      ],
      [
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'account-b',
            currentBalance: { gte: new Prisma.Decimal(100) },
          }),
          data: { currentBalance: { decrement: new Prisma.Decimal(100) } },
        }),
      ],
      [
        expect.objectContaining({
          where: expect.objectContaining({ id: 'account-c' }),
          data: { currentBalance: { increment: new Prisma.Decimal(120) } },
        }),
      ],
    ]);
  });

  it('reverses balances and keeps cancelled transfers in history', async () => {
    const existing = {
      id: 'transfer-1',
      fromAccountId: 'account-a',
      toAccountId: 'account-b',
      toPaymentSourceId: null,
      amount: new Prisma.Decimal(100),
    };
    const tx = {
      accountTransfer: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce(existing)
          .mockResolvedValueOnce({ ...existing, deletedAt: new Date() }),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
      savingsAccount: {
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
    };
    const prisma = {
      $transaction: vi.fn(
        async (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    };
    const repository = new MyMoneyRepository(prisma as never);

    await repository.cancelTransfer('user-a', 'transfer-1');

    expect(tx.savingsAccount.updateMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'account-b',
          currentBalance: { gte: new Prisma.Decimal(100) },
        }),
        data: { currentBalance: { decrement: new Prisma.Decimal(100) } },
      }),
    );
    expect(tx.savingsAccount.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({ id: 'account-a' }),
        data: { currentBalance: { increment: new Prisma.Decimal(100) } },
      }),
    );
    expect(tx.accountTransfer.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'transfer-1', userId: 'user-a', deletedAt: null },
        data: { deletedAt: expect.any(Date) },
      }),
    );
  });

  it('refuses to cancel if the destination cannot cover the reversal', async () => {
    const tx = {
      accountTransfer: {
        findFirst: vi.fn(async () => ({
          id: 'transfer-1',
          fromAccountId: 'account-a',
          toAccountId: 'account-b',
          toPaymentSourceId: null,
          amount: new Prisma.Decimal(100),
        })),
        updateMany: vi.fn(),
      },
      savingsAccount: {
        updateMany: vi.fn(async () => ({ count: 0 })),
      },
    };
    const prisma = {
      $transaction: vi.fn(
        async (callback: (transaction: typeof tx) => Promise<unknown>) =>
          callback(tx),
      ),
    };
    const repository = new MyMoneyRepository(prisma as never);

    await expect(
      repository.cancelTransfer('user-a', 'transfer-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.accountTransfer.updateMany).not.toHaveBeenCalled();
  });
});
