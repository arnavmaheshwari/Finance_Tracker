import { describe, expect, it } from 'vitest';
import { MonthlyPlanService } from './monthly-plan.service';

describe('MonthlyPlanService', () => {
  it('computes remaining after planned expenses', () => {
    const service = new MonthlyPlanService({} as never);
    const remaining = service.remaining({
      pluxeeSalary: 30000,
      savingsSalary: 70000,
      rent: 20000,
      food: 10000,
      medicines: 3000,
      investments: 25000,
      transport: 4000,
      utilities: 5000,
      other: 3000,
    });
    expect(remaining).toBe(30000);
  });
});
