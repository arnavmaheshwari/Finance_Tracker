import { BadRequestException, Injectable } from '@nestjs/common';
import { PaymentSourceRepository } from './payment-source.repository';

const PAYMENT_TYPES = [
  'CREDIT_CARD',
  'DEBIT_CARD',
  'UPI',
  'CASH',
  'BANK_TRANSFER',
  'PREPAID_CARD',
  'WALLET',
  'OTHER',
] as const;

const BANK_BACKED_TYPES = ['UPI', 'DEBIT_CARD', 'BANK_TRANSFER'];

@Injectable()
export class PaymentSourcesService {
  constructor(private readonly repository: PaymentSourceRepository) {}

  list(userId: string) {
    return this.repository.findAll(userId);
  }

  async create(
    userId: string,
    input: {
      name: string;
      type: string;
      metadata?: string;
      currentBalance?: number;
      creditLimit?: number;
    },
  ) {
    if (!PAYMENT_TYPES.includes(input.type as (typeof PAYMENT_TYPES)[number])) {
      throw new BadRequestException('Invalid payment source type');
    }
    if (!input.name.trim()) throw new BadRequestException('Name is required');
    const currentBalance = this.normalizeBalance(
      input.type,
      input.currentBalance,
    );
    const creditLimit = this.normalizeCreditLimit(
      input.type,
      input.creditLimit,
    );
    return this.repository.create(userId, {
      metadata: input.metadata,
      name: input.name.trim(),
      type: input.type,
      currentBalance,
      creditLimit,
    });
  }

  async update(
    userId: string,
    id: string,
    input: {
      name?: string;
      type?: string;
      metadata?: string;
      currentBalance?: number;
      creditLimit?: number;
    },
  ) {
    if (
      input.type &&
      !PAYMENT_TYPES.includes(input.type as (typeof PAYMENT_TYPES)[number])
    ) {
      throw new BadRequestException('Invalid payment source type');
    }
    const source = await this.repository.findById(userId, id);
    if (!source) throw new BadRequestException('Payment source not found');
    if (
      input.type &&
      input.type !== source.type &&
      (await this.repository.hasTransactions(userId, id))
    ) {
      throw new BadRequestException(
        'Payment source type cannot change after it has transaction history',
      );
    }
    if (input.name !== undefined && !input.name.trim())
      throw new BadRequestException('Name is required');
    const type = input.type || source.type;
    const currentBalance =
      input.type !== undefined || input.currentBalance !== undefined
        ? this.normalizeBalance(type, input.currentBalance)
        : undefined;
    const creditLimit =
      input.type !== undefined || input.creditLimit !== undefined
        ? this.normalizeCreditLimit(
            type,
            input.creditLimit ??
              (type === source.type && source.creditLimit !== null
                ? Number(source.creditLimit)
                : undefined),
          )
        : undefined;
    return this.repository.update(userId, id, {
      type: input.type,
      metadata: input.metadata,
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(currentBalance !== undefined || BANK_BACKED_TYPES.includes(type)
        ? { currentBalance }
        : {}),
      ...(creditLimit !== undefined || type !== 'CREDIT_CARD'
        ? { creditLimit }
        : {}),
    });
  }

  async remove(userId: string, id: string) {
    const source = await this.repository.findById(userId, id);
    if (!source) throw new BadRequestException('Payment source not found');
    return this.repository.softDelete(userId, id);
  }

  private normalizeBalance(type: string, value?: number) {
    if (BANK_BACKED_TYPES.includes(type)) return null;
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
      throw new BadRequestException(
        'Tracked balance must be a non-negative amount',
      );
    }
    return value ?? 0;
  }

  private normalizeCreditLimit(type: string, value?: number) {
    if (type !== 'CREDIT_CARD') {
      if (value !== undefined) {
        throw new BadRequestException(
          'Credit limits can only be set for credit-card sources',
        );
      }
      return null;
    }
    if (value === undefined || !Number.isFinite(value) || value < 0) {
      throw new BadRequestException('Credit-card limit must be zero or more');
    }
    return value;
  }
}
