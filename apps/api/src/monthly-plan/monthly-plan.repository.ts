import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MonthlyPlanRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByMonth(userId: string, month: Date) {
    return this.prisma.monthlyPlan.findFirst({
      where: { userId, month, deletedAt: null },
    });
  }

  upsert(userId: string, month: Date, data: Record<string, unknown>) {
    return this.prisma.monthlyPlan.upsert({
      where: { userId_month: { userId, month } },
      create: {
        ...(data as Prisma.MonthlyPlanUncheckedCreateInput),
        userId,
        month,
      },
      update: data,
    });
  }
}
