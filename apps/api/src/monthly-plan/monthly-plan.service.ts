import { Injectable } from '@nestjs/common';
import { MonthlyPlan } from '@prisma/client';
import { MonthlyPlanRepository } from './monthly-plan.repository';

export interface MonthlyPlanInput {
  pluxeeSalary: number;
  savingsSalary: number;
  rent: number;
  food: number;
  medicines: number;
  investments: number;
  transport: number;
  utilities: number;
  other: number;
}

@Injectable()
export class MonthlyPlanService {
  constructor(private readonly repository: MonthlyPlanRepository) {}

  async get(userId: string, monthValue?: string) {
    const month = this.monthStart(monthValue);
    const plan = await this.repository.findByMonth(userId, month);
    return this.withRemaining(plan);
  }

  async save(
    userId: string,
    monthValue: string | undefined,
    input: MonthlyPlanInput,
  ) {
    const month = this.monthStart(monthValue);
    const plan = await this.repository.upsert(userId, month, { ...input });
    return this.withRemaining(plan);
  }

  remaining(input: {
    pluxeeSalary: number | string | { toString(): string };
    savingsSalary: number | string | { toString(): string };
    rent: number | string | { toString(): string };
    food: number | string | { toString(): string };
    medicines: number | string | { toString(): string };
    investments: number | string | { toString(): string };
    transport: number | string | { toString(): string };
    utilities: number | string | { toString(): string };
    other: number | string | { toString(): string };
  }) {
    const income = Number(input.pluxeeSalary) + Number(input.savingsSalary);
    const planned =
      Number(input.rent) +
      Number(input.food) +
      Number(input.medicines) +
      Number(input.investments) +
      Number(input.transport) +
      Number(input.utilities) +
      Number(input.other);
    return income - planned;
  }

  private withRemaining(plan: MonthlyPlan | null) {
    if (!plan) return null;
    return { ...plan, remaining: this.remaining(plan) };
  }

  private monthStart(monthValue?: string) {
    if (monthValue && /^\d{4}-\d{2}$/.test(monthValue)) {
      return new Date(`${monthValue}-01T00:00:00.000Z`);
    }
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  }
}
