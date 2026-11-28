import { BadRequestException, Injectable } from '@nestjs/common';
import { MonthlyPlanRepository } from './monthly-plan.repository';

export interface MonthlyPlanCategoryInput {
  name: string;
  amount: number;
  pluxeeAmount?: number;
}

export interface MonthlyPlanInput {
  pluxeeSalary: number;
  savingsSalary: number;
  categories: MonthlyPlanCategoryInput[];
}

interface NormalizedMonthlyPlanInput extends Omit<
  MonthlyPlanInput,
  'categories'
> {
  categories: Array<MonthlyPlanCategoryInput & { pluxeeAmount: number }>;
}

@Injectable()
export class MonthlyPlanService {
  constructor(private readonly repository: MonthlyPlanRepository) {}

  async get(userId: string, monthValue?: string) {
    const month = this.monthStart(monthValue);
    const plan = await this.repository.findByMonth(userId, month);
    return this.withRemaining(
      plan ?? { month, pluxeeSalary: 0, savingsSalary: 0, categories: [] },
    );
  }

  async save(
    userId: string,
    monthValue: string | undefined,
    input: MonthlyPlanInput,
  ) {
    const month = this.monthStart(monthValue);
    const normalized = this.normalize(input);
    const plan = await this.repository.upsert(userId, month, normalized);
    return this.withRemaining(plan);
  }

  remaining(input: {
    pluxeeSalary: number | string | { toString(): string };
    savingsSalary: number | string | { toString(): string };
    categories: Array<{
      amount: number | string | { toString(): string };
      pluxeeAmount?: number | string | { toString(): string };
    }>;
  }) {
    const remaining = this.remainingBySource(input);
    return remaining.pluxee + remaining.savingsSalary;
  }

  remainingBySource(input: {
    pluxeeSalary: number | string | { toString(): string };
    savingsSalary: number | string | { toString(): string };
    categories: Array<{
      amount: number | string | { toString(): string };
      pluxeeAmount?: number | string | { toString(): string };
    }>;
  }) {
    const pluxeePlanned = input.categories.reduce(
      (sum, category) => sum + Number(category.pluxeeAmount || 0),
      0,
    );
    const savingsPlanned = input.categories.reduce(
      (sum, category) =>
        sum + Number(category.amount) - Number(category.pluxeeAmount || 0),
      0,
    );
    return {
      pluxee: Number(input.pluxeeSalary) - pluxeePlanned,
      savingsSalary: Number(input.savingsSalary) - savingsPlanned,
    };
  }

  private withRemaining<
    T extends {
      pluxeeSalary: number | string | { toString(): string };
      savingsSalary: number | string | { toString(): string };
      categories: Array<{
        amount: number | string | { toString(): string };
        pluxeeAmount?: number | string | { toString(): string };
      }>;
    },
  >(plan: T) {
    return {
      ...plan,
      remaining: this.remaining(plan),
      remainingBySource: this.remainingBySource(plan),
    };
  }

  private normalize(input: MonthlyPlanInput): NormalizedMonthlyPlanInput {
    for (const [label, amount] of [
      ['Pluxee salary', input.pluxeeSalary],
      ['Savings salary', input.savingsSalary],
    ] as const) {
      if (!Number.isFinite(amount) || amount < 0) {
        throw new BadRequestException(`${label} must be zero or more`);
      }
    }

    if (!Array.isArray(input.categories) || input.categories.length > 100) {
      throw new BadRequestException(
        'Provide no more than 100 budget categories',
      );
    }

    const names = new Set<string>();
    const categories = input.categories.map((category) => {
      const name =
        typeof category?.name === 'string' ? category.name.trim() : '';
      if (!name || name.length > 80) {
        throw new BadRequestException(
          'Category names must contain 1 to 80 characters',
        );
      }
      const key = name.toLocaleLowerCase();
      if (names.has(key)) {
        throw new BadRequestException('Budget category names must be unique');
      }
      names.add(key);
      if (!Number.isFinite(category.amount) || category.amount < 0) {
        throw new BadRequestException(
          `Amount for ${name} must be zero or more`,
        );
      }
      const pluxeeAmount = category.pluxeeAmount ?? 0;
      if (
        !Number.isFinite(pluxeeAmount) ||
        pluxeeAmount < 0 ||
        pluxeeAmount > category.amount
      ) {
        throw new BadRequestException(
          `Pluxee amount for ${name} must be between zero and the category amount`,
        );
      }
      return { name, amount: category.amount, pluxeeAmount };
    });

    return {
      pluxeeSalary: input.pluxeeSalary,
      savingsSalary: input.savingsSalary,
      categories,
    };
  }

  private monthStart(monthValue?: string) {
    if (monthValue) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthValue)) {
        throw new BadRequestException('Month must use YYYY-MM format');
      }
      return new Date(`${monthValue}-01T00:00:00.000Z`);
    }
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  }
}
