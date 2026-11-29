import { describe, expect, it, vi } from 'vitest';
import { DashboardService, dashboardDateKey } from './dashboard.service';

describe('DashboardService', () => {
  it('groups dashboard spending by the IST calendar date', () => {
    expect(dashboardDateKey(new Date('2026-11-28T20:00:00.000Z'))).toBe(
      '2026-11-29',
    );
  });

  it('aggregates only the transactions returned for the requested user', async () => {
    const findTransactions = vi.fn(async () => [
      {
        amount: 450,
        category: 'NEEDS',
        date: new Date('2026-11-28T20:00:00.000Z'),
        paymentSource: { name: 'UPI' },
      },
    ]);
    const service = new DashboardService({ findTransactions } as never);

    const result = await service.getDashboard('user-a', { range: 'MONTHLY' });

    expect(findTransactions).toHaveBeenCalledWith(
      'user-a',
      expect.any(Date),
      expect.any(Date),
    );
    expect(result.categoryBreakdown).toEqual([{ name: 'NEEDS', value: 450 }]);
    expect(result.spendTrend).toEqual([{ date: '2026-11-29', value: 450 }]);
  });
});
