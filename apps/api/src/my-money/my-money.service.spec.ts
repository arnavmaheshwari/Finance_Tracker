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
    };
    const service = new MyMoneyService(repository as never);
    const result = await service.overview('user-a');

    expect(result.lowBalanceAlerts).toHaveLength(1);
    expect(result.lowBalanceAlerts[0].bank).toBe('HDFC');
  });
});
