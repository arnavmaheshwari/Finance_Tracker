import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PaymentSourceRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.paymentSource.findMany({
      where: { userId, deletedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  findById(userId: string, id: string) {
    return this.prisma.paymentSource.findFirst({
      where: { id, userId, deletedAt: null },
    });
  }

  create(
    userId: string,
    input: {
      name: string;
      type: string;
      metadata?: string;
      currentBalance: number | null;
      creditLimit: number | null;
    },
  ) {
    return this.prisma.paymentSource.create({
      data: { userId, ...input },
    });
  }

  update(
    userId: string,
    id: string,
    input: {
      name?: string;
      type?: string;
      metadata?: string;
      currentBalance?: number | null;
      creditLimit?: number | null;
    },
  ) {
    return this.prisma.paymentSource.updateMany({
      where: { id, userId, deletedAt: null },
      data: input,
    });
  }

  async hasTransactions(userId: string, id: string) {
    const [transactions, repayments] = await Promise.all([
      this.prisma.transaction.count({ where: { userId, paymentSourceId: id } }),
      this.prisma.accountTransfer.count({
        where: { userId, toPaymentSourceId: id },
      }),
    ]);
    return transactions > 0 || repayments > 0;
  }

  softDelete(userId: string, id: string) {
    return this.prisma.paymentSource.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }
}
