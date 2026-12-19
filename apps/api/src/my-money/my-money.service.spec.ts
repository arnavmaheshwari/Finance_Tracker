import { BadRequestException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MyMoneyService } from './my-money.service';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MyMoneyService', () => {
  it('validates and normalizes savings account edits', async () => {
    const repository = {
      updateAccount: vi.fn(async (_userId, _id, account) => account),
    };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateAccount('user-a', 'account-1', {
        bank: '  ICICI Bank  ',
        nickname: '  Daily  ',
        currentBalance: '1250.50',
        minimumBalance: '500',
      }),
    ).resolves.toEqual({
      bank: 'ICICI Bank',
      nickname: 'Daily',
      currentBalance: 1250.5,
      minimumBalance: 500,
    });
    expect(repository.updateAccount).toHaveBeenCalledWith(
      'user-a',
      'account-1',
      {
        bank: 'ICICI Bank',
        nickname: 'Daily',
        currentBalance: 1250.5,
        minimumBalance: 500,
      },
    );
    await expect(
      service.updateAccount('user-a', 'account-1', {
        bank: 'ICICI Bank',
        currentBalance: -1,
        minimumBalance: 0,
      }),
    ).rejects.toThrow('Current balance must be a non-negative amount');
  });

  it('deletes a savings account for its owner', async () => {
    const repository = {
      deleteAccount: vi.fn(async () => ({ success: true })),
    };
    const service = new MyMoneyService(repository as never);

    await expect(service.deleteAccount('user-a', 'account-1')).resolves.toEqual(
      { success: true },
    );
    expect(repository.deleteAccount).toHaveBeenCalledWith(
      'user-a',
      'account-1',
    );
  });

  it('returns a default My Money panel order when no user layout exists', async () => {
    const repository = {
      myMoneyLayout: vi.fn(async () => null),
    };
    const service = new MyMoneyService(repository as never);

    await expect(service.getMyMoneyLayout('user-a')).resolves.toMatchObject({
      panelOrder: expect.arrayContaining([
        'mutual-funds',
        'transfer-history',
        'other-assets',
      ]),
    });
    expect(repository.myMoneyLayout).toHaveBeenCalledWith('user-a');
  });

  it('validates and saves a per-user panel order', async () => {
    const repository = {
      saveMyMoneyLayout: vi.fn(async (_userId, panelOrder) => panelOrder),
    };
    const service = new MyMoneyService(repository as never);

    const result = await service.saveMyMoneyLayout('user-a', [
      'mutual-funds',
      'savings',
    ]);

    expect(result.panelOrder.slice(0, 2)).toEqual(['mutual-funds', 'savings']);
    expect(result.panelOrder).toContain('transfer-history');
    expect(repository.saveMyMoneyLayout).toHaveBeenCalledWith(
      'user-a',
      result.panelOrder,
    );
    await expect(
      service.saveMyMoneyLayout('user-a', ['savings', 'savings']),
    ).rejects.toThrow('Invalid My Money panel order');
  });

  it('loads the saved panel order for the requested user', async () => {
    const repository = {
      myMoneyLayout: vi.fn(async () => ({
        panelOrder: JSON.stringify(['mutual-funds', 'savings']),
      })),
    };
    const service = new MyMoneyService(repository as never);

    const result = await service.getMyMoneyLayout('user-b');

    expect(result.panelOrder.slice(0, 2)).toEqual(['mutual-funds', 'savings']);
    expect(repository.myMoneyLayout).toHaveBeenCalledWith('user-b');
  });

  it('returns low-balance alerts for per-bank thresholds', async () => {
    const repository = {
      funds: vi.fn(async () => []),
      deposits: vi.fn(async () => []),
      otherAssets: vi.fn(async () => []),
      insurancePolicies: vi.fn(async () => []),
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
      otherAssets: vi.fn(async () => []),
      insurancePolicies: vi.fn(async () => []),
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

  it('includes manually valued other assets in net worth', async () => {
    const repository = {
      funds: vi.fn(async () => []),
      deposits: vi.fn(async () => []),
      otherAssets: vi.fn(async () => [
        { id: 'ppf-1', currentValue: '25000.00' },
        { id: 'epf-1', currentValue: '40000.00' },
      ]),
      insurancePolicies: vi.fn(async () => [
        { id: 'insurance-1', sumInsured: '1000000.00' },
      ]),
      accounts: vi.fn(async () => [{ currentBalance: 5000 }]),
      trackedSources: vi.fn(async () => []),
      transferHistory: vi.fn(async () => []),
    };
    const service = new MyMoneyService(repository as never);

    await expect(service.overview('user-a')).resolves.toMatchObject({
      totals: {
        otherAssets: 65000,
        allAssets: 70000,
        netWorth: 70000,
        mutualFunds: 0,
      },
      insurancePolicies: [{ id: 'insurance-1', sumInsured: '1000000.00' }],
      otherAssets: [
        { id: 'ppf-1', currentValue: '25000.00' },
        { id: 'epf-1', currentValue: '40000.00' },
      ],
    });
  });

  it('exposes cached NAV fields while retaining the existing fund values', async () => {
    const storedFund = {
      id: 'fund-1',
      amount: '1000.00',
      units: '12.5000',
      schemeCode: '12345',
      lastNav: '80.2500',
      lastNavDate: new Date('2026-11-28T00:00:00.000Z'),
      navSyncedAt: new Date('2026-11-29T00:00:00.000Z'),
    };
    const fallbackFund = {
      id: 'fund-2',
      amount: '500.00',
      units: '2',
      lastNav: null,
      lastNavDate: null,
      navSyncedAt: null,
    };
    const service = new MyMoneyService({
      funds: vi.fn(async () => [storedFund, fallbackFund]),
      deposits: vi.fn(async () => []),
      otherAssets: vi.fn(async () => []),
      insurancePolicies: vi.fn(async () => []),
      accounts: vi.fn(async () => []),
      trackedSources: vi.fn(async () => []),
      transferHistory: vi.fn(async () => []),
    } as never);

    await expect(service.overview('user-a')).resolves.toMatchObject({
      totals: {
        mutualFunds: 1503.125,
        mutualFundsInvested: 1500,
        mutualFundsUsingInvestedFallback: 1,
        allAssets: 1503.125,
        netWorth: 1503.125,
      },
      funds: expect.arrayContaining([
        {
          ...storedFund,
          currentNav: storedFund.lastNav,
          navDate: storedFund.lastNavDate,
          lastNavSyncedAt: storedFund.navSyncedAt,
        },
        {
          ...fallbackFund,
          currentNav: null,
          navDate: null,
          lastNavSyncedAt: null,
        },
      ]),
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

  it('updates all editable mutual fund holding details', async () => {
    const repository = {
      updateFund: vi.fn(async (_userId, _id, data) => data),
    };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateFund('user-a', 'fund-1', {
        amount: 125000,
        name: 'My retirement fund',
        folio: '123456',
        amc: 'Example AMC',
        startedAt: '2026-06-15',
      }),
    ).resolves.toMatchObject({
      name: 'My retirement fund',
      folio: '123456',
      amc: 'Example AMC',
      startedAt: new Date('2026-06-15T00:00:00.000Z'),
    });
  });

  it('passes mutual fund removal to the repository', async () => {
    const repository = {
      deleteFund: vi.fn(async () => ({ success: true })),
    };
    const service = new MyMoneyService(repository as never);

    await expect(service.deleteFund('user-a', 'fund-1')).resolves.toEqual({
      success: true,
    });
    expect(repository.deleteFund).toHaveBeenCalledWith('user-a', 'fund-1');
  });

  it('rejects a negative mutual fund invested amount', async () => {
    const repository = { updateFund: vi.fn() };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateFund('user-a', 'fund-1', { amount: -1 }),
    ).rejects.toThrow('Invested amount must be zero or more');
    expect(repository.updateFund).not.toHaveBeenCalled();
  });

  it('creates a PPF asset with validated manual valuation details', async () => {
    const repository = {
      createOtherAsset: vi.fn(async (_userId, data) => data),
    };
    const service = new MyMoneyService(repository as never);
    const input = {
      type: 'PPF' as const,
      name: 'My PPF',
      provider: 'India Post',
      accountReference: 'ending 1234',
      investedAmount: 10000,
      currentValue: 10500,
      valueAsOf: '2026-12-01',
      notes: 'Annual statement',
    };

    await expect(
      service.createOtherAsset('user-a', input),
    ).resolves.toMatchObject({
      type: 'PPF',
      name: 'My PPF',
      currentValue: 10500,
      valueAsOf: new Date('2026-12-01T00:00:00.000Z'),
    });
    expect(repository.createOtherAsset).toHaveBeenCalledWith(
      'user-a',
      expect.objectContaining({
        type: 'PPF',
        investedAmount: 10000,
        currentValue: 10500,
      }),
    );
  });

  it('creates insurance policies with valid dates and coverage', async () => {
    const repository = {
      createInsurancePolicy: vi.fn(async (_userId, data) => data),
    };
    const service = new MyMoneyService(repository as never);
    const input = {
      name: 'Term life policy',
      institution: 'Example Life',
      startDate: '2026-01-01',
      maturityDate: '2046-01-01',
      sumInsured: 2500000,
    };

    await expect(
      service.createInsurancePolicy('user-a', input),
    ).resolves.toMatchObject({
      name: input.name,
      institution: input.institution,
      startDate: new Date('2026-01-01T00:00:00.000Z'),
      maturityDate: new Date('2046-01-01T00:00:00.000Z'),
      sumInsured: input.sumInsured,
    });
    expect(repository.createInsurancePolicy).toHaveBeenCalledWith(
      'user-a',
      expect.objectContaining({ sumInsured: input.sumInsured }),
    );
    await expect(
      service.createInsurancePolicy('user-a', {
        ...input,
        maturityDate: '2025-12-31',
      }),
    ).rejects.toThrow('Enter valid dates with maturity after the start date');
    await expect(
      service.createInsurancePolicy('user-a', { ...input, sumInsured: 0 }),
    ).rejects.toThrow('Sum insured must be greater than zero');
  });

  it('rejects invalid custom asset type, negative values, and invalid value dates', async () => {
    const repository = { createOtherAsset: vi.fn() };
    const service = new MyMoneyService(repository as never);
    const base = {
      type: 'CUSTOM' as const,
      name: 'Savings bond',
      currentValue: 100,
      valueAsOf: '2026-12-01',
    };

    await expect(
      service.createOtherAsset('user-a', {
        ...base,
        type: 'OTHER' as never,
      }),
    ).rejects.toThrow('Choose a valid asset type');
    await expect(
      service.createOtherAsset('user-a', { ...base, currentValue: -1 }),
    ).rejects.toThrow('Current value must be zero or more');
    await expect(
      service.createOtherAsset('user-a', {
        ...base,
        valueAsOf: '2026-02-31',
      }),
    ).rejects.toThrow('Enter a valid value date');
    expect(repository.createOtherAsset).not.toHaveBeenCalled();
  });

  it('rejects units that exceed the database precision', async () => {
    const repository = { updateFund: vi.fn() };
    const service = new MyMoneyService(repository as never);

    await expect(
      service.updateFund('user-a', 'fund-1', {
        amount: 125000,
        units: 1.23456,
      }),
    ).rejects.toThrow('up to 4 decimal places');
    expect(repository.updateFund).not.toHaveBeenCalled();
  });

  it('syncs and persists the latest MFapi NAV for linked funds', async () => {
    const repository = {
      funds: vi.fn(async () => [
        { id: 'fund-1', schemeCode: '12345' },
        { id: 'fund-2', schemeCode: null },
      ]),
      saveFundNav: vi.fn(async () => undefined),
    };
    const fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        status: 'SUCCESS',
        data: [{ date: '28-11-2026', nav: '12.34560000' }],
      }),
    }));
    vi.stubGlobal('fetch', fetch);
    const service = new MyMoneyService(repository as never);

    await expect(service.syncFundNav('user-a')).resolves.toMatchObject({
      results: [
        { fundId: 'fund-1', status: 'synced', navDate: '2026-11-28' },
        { fundId: 'fund-2', status: 'unlinked' },
      ],
    });
    expect(fetch).toHaveBeenCalledWith(
      'https://api.mfapi.in/mf/12345/latest',
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(repository.saveFundNav).toHaveBeenCalledWith(
      'user-a',
      'fund-1',
      expect.objectContaining({
        nav: 12.3456,
        navDate: new Date('2026-11-28T00:00:00.000Z'),
      }),
    );
  });

  it('returns a failed sync status while preserving cached NAV data', async () => {
    const repository = {
      funds: vi.fn(async () => [{ id: 'fund-1', schemeCode: '12345' }]),
      saveFundNav: vi.fn(),
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Network unavailable');
      }),
    );
    const service = new MyMoneyService(repository as never);

    await expect(service.syncFundNav('user-a')).resolves.toMatchObject({
      results: [{ fundId: 'fund-1', status: 'failed' }],
    });
    expect(repository.saveFundNav).not.toHaveBeenCalled();
  });

  it('serves saved NAV history when MFapi is unavailable', async () => {
    const cachedHistory = [
      {
        nav: '125.25000000',
        navDate: new Date('2026-11-28T00:00:00.000Z'),
      },
    ];
    const repository = {
      findFund: vi.fn(async () => ({
        id: 'fund-1',
        schemeCode: '12345',
        startedAt: new Date('2026-01-01T00:00:00.000Z'),
        historySyncedAt: null,
      })),
      fundNavHistory: vi.fn(async () => cachedHistory),
      replaceFundNavHistory: vi.fn(),
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Network unavailable');
      }),
    );
    const service = new MyMoneyService(repository as never);

    await expect(service.fundNavHistory('user-a', 'fund-1')).resolves.toEqual({
      history: cachedHistory,
      source: 'cache',
      unavailable: true,
    });
    expect(repository.replaceFundNavHistory).not.toHaveBeenCalled();
  });

  it('fetches, sorts, and persists the requested fund NAV history', async () => {
    const repository = {
      findFund: vi.fn(async () => ({
        id: 'fund-1',
        schemeCode: '12345',
        startedAt: new Date('2026-01-01T00:00:00.000Z'),
        historySyncedAt: null,
      })),
      fundNavHistory: vi.fn(async () => []),
      replaceFundNavHistory: vi.fn(async () => undefined),
    };
    const fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        status: 'SUCCESS',
        data: [
          { date: '10-01-2026', nav: '105.25' },
          { date: '09-01-2026', nav: '104.75' },
        ],
      }),
    }));
    vi.stubGlobal('fetch', fetch);
    const service = new MyMoneyService(repository as never);

    const result = await service.fundNavHistory('user-a', 'fund-1');

    expect(result).toMatchObject({
      source: 'mfapi',
      unavailable: false,
      history: [
        { nav: 104.75, navDate: new Date('2026-01-09T00:00:00.000Z') },
        { nav: 105.25, navDate: new Date('2026-01-10T00:00:00.000Z') },
      ],
    });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /^https:\/\/api\.mfapi\.in\/mf\/12345\?startDate=2026-01-01&endDate=\d{4}-\d{2}-\d{2}$/,
      ),
      expect.any(Object),
    );
    expect(repository.replaceFundNavHistory).toHaveBeenCalledWith(
      'user-a',
      'fund-1',
      '12345',
      expect.arrayContaining([
        {
          nav: 104.75,
          navDate: new Date('2026-01-09T00:00:00.000Z'),
        },
        {
          nav: 105.25,
          navDate: new Date('2026-01-10T00:00:00.000Z'),
        },
      ]),
      expect.any(Date),
    );
  });

  it('searches and returns MFapi scheme codes without trusting query parameters', async () => {
    const fetch = vi.fn(async () => ({
      ok: true,
      json: async () => [
        { schemeCode: 125497, schemeName: 'HDFC Top 100 Fund - Direct Growth' },
        { schemeCode: 'bad', schemeName: 'Invalid scheme' },
      ],
    }));
    vi.stubGlobal('fetch', fetch);
    const service = new MyMoneyService({} as never);

    await expect(service.searchFundSchemes('HDFC Top 100')).resolves.toEqual([
      {
        schemeCode: 125497,
        schemeName: 'HDFC Top 100 Fund - Direct Growth',
      },
    ]);
    expect(fetch).toHaveBeenCalledWith(
      'https://api.mfapi.in/mf/search?q=HDFC%20Top%20100',
      expect.any(Object),
    );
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
