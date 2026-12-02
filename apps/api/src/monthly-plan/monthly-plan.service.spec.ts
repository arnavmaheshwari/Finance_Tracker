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

  it('keeps salary and Pluxee balances separate when calculating the plan', () => {
    const service = new MonthlyPlanService({} as never);

    expect(
      service.remainingBySource({
        pluxeeSalary: 8800,
        savingsSalary: 125000,
        categories: [{ amount: 32000 }, { amount: 12000 }],
      }),
    ).toEqual({ pluxee: 8800, savingsSalary: 81000 });
  });

  it('returns an empty plan instead of null when no month has been saved', async () => {
    const service = new MonthlyPlanService({
      findByMonth: vi.fn(async () => null),
      findMostRecentBefore: vi.fn(async () => null),
    } as never);

    await expect(service.get('user-a', '2026-11')).resolves.toMatchObject({
      pluxeeSalary: 0,
      savingsSalary: 0,
      categories: [],
      remaining: 0,
    });
  });

  it('reuses the most recent earlier plan for a new month without saving a copy', async () => {
    const savedPlan = {
      month: new Date('2026-11-01T00:00:00.000Z'),
      pluxeeSalary: 12000,
      savingsSalary: 85000,
      categories: [{ name: 'Rent', amount: 30000 }],
    };
    const repository = {
      findByMonth: vi.fn(async () => null),
      findMostRecentBefore: vi.fn(async () => savedPlan),
      upsert: vi.fn(),
    };
    const service = new MonthlyPlanService(repository as never);

    await expect(service.get('user-a', '2026-12')).resolves.toMatchObject({
      pluxeeSalary: 12000,
      savingsSalary: 85000,
      categories: [{ name: 'Rent', amount: 30000 }],
      remainingBySource: { pluxee: 12000, savingsSalary: 55000 },
    });
    expect(repository.findMostRecentBefore).toHaveBeenCalledWith(
      'user-a',
      new Date('2026-12-01T00:00:00.000Z'),
    );
    expect(repository.upsert).not.toHaveBeenCalled();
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
});
