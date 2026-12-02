import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MonthlyPlanRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByMonth(userId: string, month: Date) {
    return this.prisma.monthlyPlan.findFirst({
      where: { userId, month, deletedAt: null },
      include: { categories: { orderBy: { createdAt: 'asc' } } },
    });
  }

  findMostRecentBefore(userId: string, month: Date) {
    return this.prisma.monthlyPlan.findFirst({
      where: { userId, month: { lt: month }, deletedAt: null },
      orderBy: { month: 'desc' },
      include: { categories: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async upsert(
    userId: string,
    month: Date,
    data: {
      pluxeeSalary: number;
      savingsSalary: number;
      categories: Array<{ name: string; amount: number }>;
    },
  ) {
    const { categories, ...planData } = data;
    return this.prisma.$transaction(async (tx) => {
      const plan = await tx.monthlyPlan.upsert({
        where: { userId_month: { userId, month } },
        create: { ...planData, userId, month },
        update: planData,
      });

      await tx.monthlyPlanCategory.deleteMany({ where: { planId: plan.id } });
      if (categories.length) {
        await tx.monthlyPlanCategory.createMany({
          data: categories.map((category) => ({
            ...category,
            planId: plan.id,
          })),
        });
      }

      return tx.monthlyPlan.findUniqueOrThrow({
        where: { id: plan.id },
        include: { categories: { orderBy: { createdAt: 'asc' } } },
      });
    });
  }
}
