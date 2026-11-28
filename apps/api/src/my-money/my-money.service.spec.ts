import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { MyMoneyService } from './my-money.service';

describe('MyMoneyService', () => {
  it('returns low-balance alerts for per-bank thresholds', async () => {
    const repository = {
      funds: vi.fn(async () => []),
      deposits: vi.fn(async () => []),
      accounts: vi.fn(async () => [
        {
          id: 'savings-1',
          bank: 'HDFC',
          nickname: 'Primary',
          currentBalance: 900,
          minimumBalance: 1000,
        },
      ]),
      trackedSources: vi.fn(async () => []),
    };
    const service = new MyMoneyService(repository as never);
    const result = await service.overview('user-a');

    expect(result.lowBalanceAlerts).toHaveLength(1);
    expect(result.lowBalanceAlerts[0].bank).toBe('HDFC');
  });

  it('includes prepaid balances and card debt in net assets', async () => {
    const repository = {
      funds: vi.fn(async () => []),
      deposits: vi.fn(async () => []),
      accounts: vi.fn(async () => [{ currentBalance: 1000 }]),
      trackedSources: vi.fn(async () => [
        { type: 'PREPAID_CARD', currentBalance: 250 },
        { type: 'CREDIT_CARD', currentBalance: 100 },
      ]),
    };
    const service = new MyMoneyService(repository as never);

    await expect(service.overview('user-a')).resolves.toMatchObject({
      totals: {
        savings: 1000,
        paymentSourceAssets: 250,
        creditCardDebt: 100,
        allAssets: 1250,
        netWorth: 1150,
      },
    });
  });

  it('passes valid account transfers to the repository', async () => {
    const repository = {
      transfer: vi.fn(async () => ({ id: 'transfer-1' })),
    };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.transfer('user-a', {
        fromAccountId: 'account-a',
        toAccountId: 'account-b',
        amount: 250,
        description: 'Savings',
      }),
    ).resolves.toEqual({ id: 'transfer-1' });
  });

  it('rejects non-positive transfer amounts', async () => {
    const service = new MyMoneyService({ transfer: vi.fn() } as never);
    await expect(
      service.transfer('user-a', {
        fromAccountId: 'account-a',
        toAccountId: 'account-b',
        amount: 0,
        description: 'Savings',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires a transfer description', async () => {
    const repository = { transfer: vi.fn() };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.transfer('user-a', {
        fromAccountId: 'account-a',
        toAccountId: 'account-b',
        amount: 250,
        description: '   ',
      }),
    ).rejects.toThrow('Transfer description is required');
    expect(repository.transfer).not.toHaveBeenCalled();
  });
});
