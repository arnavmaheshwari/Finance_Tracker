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

@Injectable()
export class PaymentSourcesService {
  constructor(private readonly repository: PaymentSourceRepository) {}

  list(userId: string) {
    return this.repository.findAll(userId);
  }

  async create(
    userId: string,
    input: { name: string; type: string; metadata?: string },
  ) {
    if (!PAYMENT_TYPES.includes(input.type as (typeof PAYMENT_TYPES)[number])) {
      throw new BadRequestException('Invalid payment source type');
    }
    if (!input.name.trim()) throw new BadRequestException('Name is required');
    return this.repository.create(userId, {
      ...input,
      name: input.name.trim(),
    });
  }

  async update(
    userId: string,
    id: string,
    input: { name?: string; type?: string; metadata?: string },
  ) {
    if (
      input.type &&
      !PAYMENT_TYPES.includes(input.type as (typeof PAYMENT_TYPES)[number])
    ) {
      throw new BadRequestException('Invalid payment source type');
    }
    const source = await this.repository.findById(userId, id);
    if (!source) throw new BadRequestException('Payment source not found');
    if (input.name !== undefined && !input.name.trim())
      throw new BadRequestException('Name is required');
    return this.repository.update(userId, id, {
      ...input,
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    });
  }

  async remove(userId: string, id: string) {
    const source = await this.repository.findById(userId, id);
    if (!source) throw new BadRequestException('Payment source not found');
    return this.repository.softDelete(userId, id);
  }
}
