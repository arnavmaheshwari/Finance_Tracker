import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  findTransactions(userId: string, from: Date, to: Date) {
    return this.prisma.transaction.findMany({
      where: {
        userId,
        deletedAt: null,
        date: { gte: from, lte: to },
        type: 'DEBIT',
      },
      include: { paymentSource: true },
      orderBy: { date: 'asc' },
    });
  }
}
