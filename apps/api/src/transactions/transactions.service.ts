import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  TransactionFilters,
  TransactionRepository,
} from './transaction.repository';

export interface TransactionInput {
  amount: number;
  date: string;
  category: string;
  subCategory: string;
  paymentSourceId: string;
  accountId?: string;
  type: 'DEBIT' | 'CREDIT';
  note?: string;
  tags?: string[];
  billPaid?: boolean;
  reminderDate?: string;
}

@Injectable()
export class TransactionsService {
  constructor(
    private readonly repository: TransactionRepository,
    private readonly prisma: PrismaService,
  ) {}

  list(userId: string, filters: TransactionFilters) {
    return this.repository.findAll(userId, filters);
  }

  async exportCsv(userId: string, filters: TransactionFilters) {
    const transactions = await this.repository.findAll(userId, filters);
    const escape = (value: unknown) => {
      const text = value == null ? '' : String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };
    const rows = [
      [
        'Date',
        'Category',
        'Sub-category',
        'Type',
        'Amount',
        'Payment source',
        'Bank account',
        'Note',
        'Tags',
      ],
      ...transactions.map((transaction) => [
        transaction.date.toISOString(),
        transaction.category,
        transaction.subCategory,
        transaction.type,
        Number(transaction.amount).toFixed(2),
        transaction.paymentSource.name,
        transaction.account
          ? transaction.account.nickname || transaction.account.bank
          : '',
        transaction.note || '',
        transaction.tags || '',
      ]),
    ];
    return rows.map((row) => row.map(escape).join(',')).join('\r\n');
  }

  async create(userId: string, input: TransactionInput) {
    const normalized = await this.normalize(userId, input);
    return this.repository.create(userId, normalized);
  }

  async bulkCreate(userId: string, inputs: TransactionInput[]) {
    if (!inputs.length)
      throw new BadRequestException('At least one transaction is required');
    if (inputs.length > 500)
      throw new BadRequestException('A maximum of 500 rows is supported');
    const normalized = [];
    for (const input of inputs)
      normalized.push(await this.normalize(userId, input));
    return this.repository.createMany(userId, normalized);
  }

  async update(userId: string, id: string, input: Partial<TransactionInput>) {
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Transaction not found');
    const merged = {
      amount: Number(existing.amount),
      date: existing.date.toISOString(),
      category: existing.category,
      subCategory: existing.subCategory,
      paymentSourceId: existing.paymentSourceId,
      accountId: existing.accountId || undefined,
      type: existing.type as 'DEBIT' | 'CREDIT',
      note: existing.note || undefined,
      tags: existing.tags ? JSON.parse(existing.tags) : undefined,
      billPaid: existing.billPaid ?? undefined,
      reminderDate: existing.reminderDate?.toISOString(),
      ...input,
    };
    return this.repository.update(
      userId,
      id,
      await this.normalize(userId, merged),
    );
  }

  async remove(userId: string, id: string) {
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Transaction not found');
    return this.repository.softDelete(userId, id);
  }

  private async normalize(userId: string, input: TransactionInput) {
    if (!['INCOME', 'INVESTMENTS', 'NEEDS', 'WANTS'].includes(input.category)) {
      throw new BadRequestException('Invalid top-level category');
    }
    if (!['DEBIT', 'CREDIT'].includes(input.type)) {
      throw new BadRequestException('Invalid transaction type');
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new BadRequestException('Amount must be greater than zero');
    }
    if (!input.subCategory.trim())
      throw new BadRequestException('Sub-category is required');

    const source = await this.prisma.paymentSource.findFirst({
      where: { id: input.paymentSourceId, userId, deletedAt: null },
    });
    if (!source) throw new BadRequestException('Payment source not found');
    const bankBacked = ['UPI', 'DEBIT_CARD', 'BANK_TRANSFER'].includes(
      source.type,
    );
    const creditCard = source.type === 'CREDIT_CARD';
    if (bankBacked && !input.accountId) {
      throw new BadRequestException(
        'Select the bank account used for this payment source',
      );
    }
    if (input.accountId && !bankBacked && !creditCard) {
      throw new BadRequestException(
        'Choose a bank account only for bank-backed or credit-card transactions',
      );
    }
    if (bankBacked || (creditCard && input.accountId)) {
      const account = await this.prisma.savingsAccount.findFirst({
        where: { id: input.accountId, userId, deletedAt: null },
      });
      if (!account) throw new BadRequestException('Bank account not found');
    }

    return {
      amount: input.amount,
      date: new Date(input.date),
      category: input.category,
      subCategory: input.subCategory.trim(),
      paymentSourceId: input.paymentSourceId,
      accountId: input.accountId || null,
      type: input.type,
      note: input.note?.trim() || null,
      tags: input.tags?.length ? JSON.stringify(input.tags) : null,
      billPaid: input.billPaid ?? null,
      reminderDate: input.reminderDate ? new Date(input.reminderDate) : null,
    };
  }
}
