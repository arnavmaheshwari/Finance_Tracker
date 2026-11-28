import { describe, expect, it, vi } from 'vitest';
import { MonthlyPlanService } from './monthly-plan.service';

describe('MonthlyPlanService', () => {
  it('computes remaining after user-defined planned expenses', () => {
    const service = new MonthlyPlanService({} as never);
    const remaining = service.remaining({
      pluxeeSalary: 30000,
      savingsSalary: 70000,
      categories: [
        { amount: 20000 },
        { amount: 10000 },
        { amount: 3000 },
        { amount: 25000 },
        { amount: 4000 },
        { amount: 5000 },
        { amount: 3000 },
      ],
    });
    expect(remaining).toBe(30000);
  });

  it('calculates remaining salary and Pluxee balances separately', () => {
    const service = new MonthlyPlanService({} as never);

    expect(
      service.remainingBySource({
        pluxeeSalary: 8800,
        savingsSalary: 125000,
        categories: [
          { amount: 32000, pluxeeAmount: 0 },
          { amount: 12000, pluxeeAmount: 8000 },
        ],
      }),
    ).toEqual({ pluxee: 800, savingsSalary: 89000 });
  });

  it('returns an empty plan instead of null when no month has been saved', async () => {
    const service = new MonthlyPlanService({
      findByMonth: vi.fn(async () => null),
    } as never);

    await expect(service.get('user-a', '2026-11')).resolves.toMatchObject({
      pluxeeSalary: 0,
      savingsSalary: 0,
      categories: [],
      remaining: 0,
    });
  });

  it('rejects duplicate category names case-insensitively', async () => {
    const service = new MonthlyPlanService({ upsert: vi.fn() } as never);

    await expect(
      service.save('user-a', '2026-11', {
        pluxeeSalary: 0,
        savingsSalary: 0,
        categories: [
          { name: 'Food', amount: 100 },
          { name: 'food', amount: 50 },
        ],
      }),
    ).rejects.toThrow('Budget category names must be unique');
  });

  it('rejects Pluxee allocation above the budget category amount', async () => {
    const service = new MonthlyPlanService({ upsert: vi.fn() } as never);

    await expect(
      service.save('user-a', '2026-11', {
        pluxeeSalary: 8000,
        savingsSalary: 10000,
        categories: [{ name: 'Food', amount: 1000, pluxeeAmount: 1001 }],
      }),
    ).rejects.toThrow(
      'Pluxee amount for Food must be between zero and the category amount',
    );
  });
});
