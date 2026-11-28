import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { TransactionRepository } from './transaction.repository';

function nestedValue(value: unknown, ...keys: string[]): unknown {
  return keys.reduce((current, key) => {
    if (current === null || typeof current !== 'object') {
      throw new Error(`Expected object while reading ${key}`);
    }
    return (current as Record<string, unknown>)[key];
  }, value);
}

function createRepository(source: {
  id: string;
  type: string;
  name: string;
  currentBalance: Prisma.Decimal | null;
}) {
  const calls = {
    paymentSourceUpdate: [] as unknown[],
    paymentSourceUpdateMany: [] as unknown[],
    savingsAccountUpdateMany: [] as unknown[],
    transactionCreate: [] as unknown[],
    transactionUpdate: [] as unknown[],
  };
  const tx = {
    paymentSource: {
      findFirst: vi.fn(async () => source),
      update: vi.fn(async (...args: unknown[]) => {
        calls.paymentSourceUpdate.push(args[0]);
        return undefined;
      }),
      updateMany: vi.fn(async (...args: unknown[]) => {
        calls.paymentSourceUpdateMany.push(args[0]);
        return { count: 1 };
      }),
    },
    savingsAccount: {
      findFirst: vi.fn(async () => ({ id: 'bank-1' })),
      update: vi.fn(async () => undefined),
      updateMany: vi.fn(async (...args: unknown[]) => {
        calls.savingsAccountUpdateMany.push(args[0]);
        return { count: 1 };
      }),
    },
    transaction: {
      create: vi.fn(async (...args: unknown[]) => {
        calls.transactionCreate.push(args[0]);
        return { id: 'transaction-1' };
      }),
      createMany: vi.fn(async () => ({ count: 1 })),
      findFirst: vi.fn(),
      update: vi.fn(async (...args: unknown[]) => {
        calls.transactionUpdate.push(args[0]);
        return { id: 'transaction-1' };
      }),
    },
  };
  const prisma = {
    $transaction: vi.fn(
      async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
    ),
  };
  return { repository: new TransactionRepository(prisma as never), tx, calls };
}

describe('TransactionRepository balance tracking', () => {
  it('deducts a debit-card expense from the selected bank account', async () => {
    const { repository, tx, calls } = createRepository({
      id: 'debit-card',
      type: 'DEBIT_CARD',
      name: 'Debit Card',
      currentBalance: null,
    });

    await repository.create('user-a', {
      amount: 125,
      type: 'DEBIT',
      paymentSourceId: 'debit-card',
      accountId: 'bank-1',
    });

    expect(
      String(
        nestedValue(
          calls.savingsAccountUpdateMany[0],
          'data',
          'currentBalance',
          'decrement',
        ),
      ),
    ).toBe('125');
    expect(
      String(
        nestedValue(
          calls.savingsAccountUpdateMany[0],
          'where',
          'currentBalance',
          'gte',
        ),
      ),
    ).toBe('125');
    expect(
      nestedValue(calls.transactionCreate[0], 'data', 'balanceApplied'),
    ).toBe(true);
    tx.savingsAccount.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      repository.create('user-a', {
        amount: 125,
        type: 'DEBIT',
        paymentSourceId: 'debit-card',
        accountId: 'bank-1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reduces the Pluxee balance for a debit and rejects overspending', async () => {
    const { repository, tx, calls } = createRepository({
      id: 'pluxee',
      type: 'PREPAID_CARD',
      name: 'Pluxee',
      currentBalance: new Prisma.Decimal(300),
    });

    await repository.create('user-a', {
      amount: 125,
      type: 'DEBIT',
      paymentSourceId: 'pluxee',
    });

    expect(
      String(
        nestedValue(
          calls.paymentSourceUpdateMany[0],
          'data',
          'currentBalance',
          'decrement',
        ),
      ),
    ).toBe('125');
    expect(
      String(
        nestedValue(
          calls.paymentSourceUpdateMany[0],
          'where',
          'currentBalance',
          'gte',
        ),
      ),
    ).toBe('125');
    tx.paymentSource.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      repository.create('user-a', {
        amount: 200,
        type: 'DEBIT',
        paymentSourceId: 'pluxee',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reverses an applied card balance when a transaction is deleted', async () => {
    const { repository, tx, calls } = createRepository({
      id: 'credit-card',
      type: 'CREDIT_CARD',
      name: 'Credit Card',
      currentBalance: new Prisma.Decimal(500),
    });
    tx.transaction.findFirst.mockResolvedValue({
      id: 'transaction-1',
      paymentSourceId: 'credit-card',
      accountId: null,
      amount: new Prisma.Decimal(125),
      type: 'DEBIT',
      balanceApplied: true,
    });

    await repository.softDelete('user-a', 'transaction-1');

    expect(
      String(
        nestedValue(
          calls.paymentSourceUpdate[0],
          'data',
          'currentBalance',
          'decrement',
        ),
      ),
    ).toBe('125');
    expect(tx.transaction.update).toHaveBeenCalled();
  });

  it('does not apply balances when editing a legacy transaction', async () => {
    const { repository, tx, calls } = createRepository({
      id: 'debit-card',
      type: 'DEBIT_CARD',
      name: 'Debit Card',
      currentBalance: null,
    });
    tx.transaction.findFirst.mockResolvedValue({
      id: 'transaction-1',
      paymentSourceId: 'debit-card',
      accountId: 'bank-1',
      amount: new Prisma.Decimal(100),
      type: 'DEBIT',
      balanceApplied: false,
    });

    await repository.update('user-a', 'transaction-1', {
      amount: 125,
      type: 'DEBIT',
      paymentSourceId: 'debit-card',
      accountId: 'bank-1',
    });

    expect(tx.savingsAccount.updateMany).not.toHaveBeenCalled();
    expect(
      nestedValue(calls.transactionUpdate[0], 'data', 'balanceApplied'),
    ).toBe(false);
  });
});
