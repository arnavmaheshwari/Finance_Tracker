import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface TransactionFilters {
  category?: string;
  subCategory?: string;
  paymentSourceId?: string;
  type?: 'DEBIT' | 'CREDIT';
  from?: string;
  to?: string;
  minAmount?: number;
  maxAmount?: number;
  search?: string;
}

@Injectable()
export class TransactionRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string, filters: TransactionFilters) {
    const where: Prisma.TransactionWhereInput = {
      userId,
      deletedAt: null,
    };
    if (filters.category) where.category = filters.category;
    if (filters.subCategory) where.subCategory = filters.subCategory;
    if (filters.paymentSourceId)
      where.paymentSourceId = filters.paymentSourceId;
    if (filters.type) where.type = filters.type;
    if (filters.from || filters.to) {
      where.date = {
        ...(filters.from ? { gte: new Date(filters.from) } : {}),
        ...(filters.to ? { lte: new Date(filters.to) } : {}),
      };
    }
    if (filters.minAmount !== undefined || filters.maxAmount !== undefined) {
      where.amount = {
        ...(filters.minAmount !== undefined
          ? { gte: new Prisma.Decimal(filters.minAmount) }
          : {}),
        ...(filters.maxAmount !== undefined
          ? { lte: new Prisma.Decimal(filters.maxAmount) }
          : {}),
      };
    }
    if (filters.search) {
      where.OR = [
        { note: { contains: filters.search } },
        { subCategory: { contains: filters.search } },
        { tags: { contains: filters.search } },
      ];
    }
    return this.prisma.transaction.findMany({
      where,
      include: { paymentSource: true },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  findById(userId: string, id: string) {
    return this.prisma.transaction.findFirst({
      where: { id, userId, deletedAt: null },
      include: { paymentSource: true },
    });
  }

  create(userId: string, input: Record<string, unknown>) {
    return this.prisma.transaction.create({
      data: {
        ...(input as Prisma.TransactionUncheckedCreateInput),
        userId,
      },
      include: { paymentSource: true },
    });
  }

  createMany(userId: string, inputs: Record<string, unknown>[]) {
    return this.prisma.transaction.createMany({
      data: inputs.map((input) => ({
        ...(input as Prisma.TransactionUncheckedCreateInput),
        userId,
      })),
    });
  }

  update(userId: string, id: string, input: Record<string, unknown>) {
    return this.prisma.transaction.updateMany({
      where: { id, userId, deletedAt: null },
      data: input,
    });
  }

  softDelete(userId: string, id: string) {
    return this.prisma.transaction.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }
}
