import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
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

  it('rejects bulk entries above the batch limit', async () => {
    const service = new TransactionsService({} as never, {} as never);
    await expect(
      service.bulkCreate('user-a', Array(501).fill({})),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
