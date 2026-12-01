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
      transferHistory: vi.fn(async () => [{ id: 'transfer-1' }]),
    };
    const service = new MyMoneyService(repository as never);
    const result = await service.overview('user-a');

    expect(result.lowBalanceAlerts).toHaveLength(1);
    expect(result.lowBalanceAlerts[0].bank).toBe('HDFC');
    expect(result.transfers).toEqual([{ id: 'transfer-1' }]);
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
      transferHistory: vi.fn(async () => []),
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

  it('passes valid transfer edits to the repository', async () => {
    const repository = {
      updateTransfer: vi.fn(async () => ({ id: 'transfer-1' })),
    };
    const service = new MyMoneyService(repository as never);
    const input = {
      fromAccountId: 'account-a',
      toAccountId: 'account-b',
      amount: 300,
      description: 'Corrected transfer',
    };

    await expect(
      service.updateTransfer('user-a', 'transfer-1', input),
    ).resolves.toEqual({ id: 'transfer-1' });
    expect(repository.updateTransfer).toHaveBeenCalledWith(
      'user-a',
      'transfer-1',
      input,
    );
  });

  it('rejects invalid transfer edits before reaching the repository', async () => {
    const repository = { updateTransfer: vi.fn() };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateTransfer('user-a', 'transfer-1', {
        fromAccountId: 'account-a',
        toAccountId: 'account-a',
        amount: 300,
        description: 'Corrected transfer',
      }),
    ).rejects.toThrow('Source and destination must be different accounts');
    expect(repository.updateTransfer).not.toHaveBeenCalled();
  });

  it('passes transfer cancellation to the repository', async () => {
    const repository = {
      cancelTransfer: vi.fn(async () => ({ id: 'transfer-1' })),
    };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.cancelTransfer('user-a', 'transfer-1'),
    ).resolves.toEqual({ id: 'transfer-1' });
    expect(repository.cancelTransfer).toHaveBeenCalledWith(
      'user-a',
      'transfer-1',
    );
  });

  it('updates a mutual fund invested amount', async () => {
    const repository = {
      updateFund: vi.fn(async (_userId, _id, data) => ({
        id: 'fund-1',
        ...data,
      })),
    };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateFund('user-a', 'fund-1', { amount: 125000 }),
    ).resolves.toEqual({ id: 'fund-1', amount: 125000 });
  });

  it('rejects a negative mutual fund invested amount', async () => {
    const repository = { updateFund: vi.fn() };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateFund('user-a', 'fund-1', { amount: -1 }),
    ).rejects.toThrow('Invested amount must be zero or more');
    expect(repository.updateFund).not.toHaveBeenCalled();
  });

  it('updates a fixed deposit maturity amount', async () => {
    const repository = {
      findDeposit: vi.fn(async () => ({
        bank: 'ICICI Bank',
        startDate: new Date('2007-06-28T00:00:00.000Z'),
        maturityDate: new Date('2029-11-29T00:00:00.000Z'),
      })),
      updateDeposit: vi.fn(async (_userId, _id, data) => data),
    };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateDeposit('user-a', 'fd-1', { maturityAmount: 105281 }),
    ).resolves.toEqual({ maturityAmount: 105281 });
  });

  it('rejects an FD maturity date on or before its start date', async () => {
    const repository = {
      findDeposit: vi.fn(async () => ({
        startDate: new Date('2026-06-01T00:00:00.000Z'),
        maturityDate: new Date('2027-06-01T00:00:00.000Z'),
      })),
      updateDeposit: vi.fn(),
    };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateDeposit('user-a', 'fd-1', {
        maturityDate: '2026-01-01',
      }),
    ).rejects.toThrow('Maturity date must be after the start date');
    expect(repository.updateDeposit).not.toHaveBeenCalled();
  });

  it('does not allow editing a closed fixed deposit', async () => {
    const repository = {
      findDeposit: vi.fn(async () => ({
        closed: true,
        startDate: new Date('2026-06-01T00:00:00.000Z'),
        maturityDate: new Date('2027-06-01T00:00:00.000Z'),
      })),
      updateDeposit: vi.fn(),
    };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateDeposit('user-a', 'fd-1', { maturityAmount: 100 }),
    ).rejects.toThrow('Fixed deposit is already closed');
    expect(repository.updateDeposit).not.toHaveBeenCalled();
  });

  it('passes a valid FD closure payout and receiving account to the repository', async () => {
    const repository = {
      closeDeposit: vi.fn(async () => ({ id: 'fd-1', closed: true })),
    };
    const service = new MyMoneyService(repository as never);
    const input = { accountId: 'account-1', payoutAmount: 105281 };

    await expect(
      service.closeDeposit('user-a', 'fd-1', input),
    ).resolves.toEqual({ id: 'fd-1', closed: true });
    expect(repository.closeDeposit).toHaveBeenCalledWith(
      'user-a',
      'fd-1',
      input,
    );
  });

  it('requires a positive actual payout when closing an FD', async () => {
    const repository = { closeDeposit: vi.fn() };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.closeDeposit('user-a', 'fd-1', {
        accountId: 'account-1',
        payoutAmount: 0,
      }),
    ).rejects.toThrow('Payout amount must be greater than zero');
    expect(repository.closeDeposit).not.toHaveBeenCalled();
  });
});
