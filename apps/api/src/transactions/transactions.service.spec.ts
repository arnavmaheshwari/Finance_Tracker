import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { TransactionsService } from './transactions.service';

describe('TransactionsService', () => {
  it('rejects a payment source owned by another user', async () => {
    const prisma = {
      paymentSource: {
        findFirst: async () => null,
      },
    };
    const repository = {
      create: async () => undefined,
    };
    const service = new TransactionsService(
      repository as never,
      prisma as never,
    );

    await expect(
      service.create('user-a', {
        amount: 450,
        date: '2026-11-28',
        category: 'NEEDS',
        subCategory: 'Groceries',
        paymentSourceId: 'user-b-source',
        type: 'DEBIT',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires a bank account for debit-card and UPI transactions', async () => {
    const service = new TransactionsService(
      { create: vi.fn() } as never,
      {
        paymentSource: {
          findFirst: vi.fn(async () => ({
            id: 'source-1',
            type: 'DEBIT_CARD',
          })),
        },
        savingsAccount: { findFirst: vi.fn() },
      } as never,
    );

    await expect(
      service.create('user-a', {
        amount: 450,
        date: '2026-11-28',
        category: 'NEEDS',
        subCategory: 'Groceries',
        paymentSourceId: 'source-1',
        type: 'DEBIT',
      }),
    ).rejects.toThrow('Select the bank account used for this payment source');
  });

  it('accepts a user-defined income transaction category', async () => {
    const repository = { create: vi.fn(async () => ({ id: 'transaction-1' })) };
    const service = new TransactionsService(
      repository as never,
      {
        paymentSource: {
          findFirst: vi.fn(async () => ({
            id: 'source-1',
            type: 'PREPAID_CARD',
          })),
        },
        savingsAccount: { findFirst: vi.fn() },
      } as never,
    );

    await service.create('user-a', {
      amount: 1000,
      date: '2026-11-28',
      category: 'INCOME',
      subCategory: 'Salary',
      paymentSourceId: 'source-1',
      type: 'CREDIT',
    });

    expect(repository.create).toHaveBeenCalledWith(
      'user-a',
      expect.objectContaining({ category: 'INCOME', type: 'CREDIT' }),
    );
  });

  it('keeps an optional linked bank account on credit-card transactions', async () => {
    const repository = { create: vi.fn(async () => ({ id: 'transaction-1' })) };
    const service = new TransactionsService(
      repository as never,
      {
        paymentSource: {
          findFirst: vi.fn(async () => ({
            id: 'source-1',
            type: 'CREDIT_CARD',
          })),
        },
        savingsAccount: {
          findFirst: vi.fn(async () => ({ id: 'account-1' })),
        },
      } as never,
    );

    await service.create('user-a', {
      amount: 650,
      date: '2026-11-28',
      category: 'WANTS',
      subCategory: 'Entertainment',
      paymentSourceId: 'source-1',
      accountId: 'account-1',
      type: 'DEBIT',
    });

    expect(repository.create).toHaveBeenCalledWith(
      'user-a',
      expect.objectContaining({ accountId: 'account-1' }),
    );
  });

  it('rejects bulk entries above the batch limit', async () => {
    const service = new TransactionsService({} as never, {} as never);
    await expect(
      service.bulkCreate('user-a', Array(501).fill({})),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('normalizes and creates a valid bulk batch', async () => {
    const prisma = {
      paymentSource: { findFirst: vi.fn(async () => ({ id: 'source-1' })) },
    };
    const repository = { createMany: vi.fn(async () => ({ count: 1 })) };
    const service = new TransactionsService(
      repository as never,
      prisma as never,
    );

    const result = await service.bulkCreate('user-a', [
      {
        amount: 450,
        date: '2026-11-28',
        category: 'NEEDS',
        subCategory: 'Groceries',
        paymentSourceId: 'source-1',
        type: 'DEBIT',
      },
    ]);

    expect(result).toEqual({ count: 1 });
    expect(repository.createMany).toHaveBeenCalledOnce();
  });
});
