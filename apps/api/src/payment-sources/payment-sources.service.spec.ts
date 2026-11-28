import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PaymentSourcesService } from './payment-sources.service';

describe('PaymentSourcesService credit limits', () => {
  it('requires and stores a credit limit for a new credit-card source', async () => {
    const repository = {
      create: vi.fn(async (_userId: string, input: unknown) => input),
    };
    const service = new PaymentSourcesService(repository as never);

    await expect(
      service.create('user-a', {
        name: 'Card',
        type: 'CREDIT_CARD',
        currentBalance: 1200,
        creditLimit: 50000,
      }),
    ).resolves.toMatchObject({
      creditLimit: 50000,
      currentBalance: 1200,
    });
    expect(repository.create).toHaveBeenCalledOnce();

    await expect(
      service.create('user-a', {
        name: 'Missing limit',
        type: 'CREDIT_CARD',
      }),
    ).rejects.toThrow('Credit-card limit must be zero or more');
  });

  it('allows the card limit to increase without changing its balance', async () => {
    const repository = {
      findById: vi.fn(async () => ({
        id: 'card-1',
        type: 'CREDIT_CARD',
        currentBalance: 1200,
        creditLimit: 50000,
      })),
      update: vi.fn(
        async (_userId: string, _id: string, input: unknown) => input,
      ),
      hasTransactions: vi.fn(async () => false),
    };
    const service = new PaymentSourcesService(repository as never);

    const update = await service.update('user-a', 'card-1', {
      creditLimit: 75000,
    });
    expect(update).toMatchObject({ creditLimit: 75000 });
    expect(update).not.toHaveProperty('currentBalance');
  });

  it('rejects a negative credit limit', async () => {
    const service = new PaymentSourcesService({} as never);

    await expect(
      service.create('user-a', {
        name: 'Card',
        type: 'CREDIT_CARD',
        creditLimit: -1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
