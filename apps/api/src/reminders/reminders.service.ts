import { BadRequestException, Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ReminderRepository } from './reminder.repository';

export interface ReminderInput {
  title: string;
  amount?: number;
  date: string;
  time?: string;
  recurrence?: string;
  notes?: string;
}

const RECURRENCES = [
  'NONE',
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'BI_MONTHLY',
  'QUARTERLY',
  'BI_ANNUAL',
  'ANNUALLY',
] as const;

@Injectable()
export class RemindersService {
  constructor(private readonly repository: ReminderRepository) {}

  list(userId: string) {
    return this.repository.findAll(userId);
  }

  due(userId: string) {
    return this.repository.findDue(userId, new Date());
  }

  async create(userId: string, input: ReminderInput) {
    if (!input.title.trim()) throw new BadRequestException('Title is required');
    const recurrence = (input.recurrence || 'NONE').toUpperCase();
    if (!RECURRENCES.includes(recurrence as (typeof RECURRENCES)[number])) {
      throw new BadRequestException('Invalid recurrence');
    }
    const date = new Date(input.date);
    if (Number.isNaN(date.getTime()))
      throw new BadRequestException('Invalid date');

    return this.repository.create(userId, {
      title: input.title.trim(),
      amount: input.amount ?? null,
      date,
      time: input.time?.trim() || null,
      recurrence,
      notes: input.notes?.trim() || null,
      nextOccurrence: date,
    });
  }

  async update(userId: string, id: string, input: Partial<ReminderInput>) {
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    const recurrence = input.recurrence
      ? input.recurrence.toUpperCase()
      : existing.recurrence;
    if (!RECURRENCES.includes(recurrence as (typeof RECURRENCES)[number])) {
      throw new BadRequestException('Invalid recurrence');
    }
    const date = input.date !== undefined ? new Date(input.date) : undefined;
    if (date && Number.isNaN(date.getTime()))
      throw new BadRequestException('Invalid date');
    return this.repository.update(userId, id, {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.amount !== undefined ? { amount: input.amount } : {}),
      ...(date ? { date, nextOccurrence: date, snoozedUntil: null } : {}),
      ...(input.time !== undefined ? { time: input.time } : {}),
      recurrence,
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    });
  }

  async snooze(userId: string, id: string, until: string) {
    const date = new Date(until);
    if (Number.isNaN(date.getTime()))
      throw new BadRequestException('Invalid snooze date');
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    return this.repository.setSnooze(userId, id, date);
  }

  async done(userId: string, id: string) {
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    if (existing.recurrence === 'NONE') {
      return this.repository.markDone(userId, id);
    }
    return this.repository.advance(
      userId,
      id,
      this.nextOccurrence(existing.nextOccurrence, existing.recurrence),
    );
  }

  async remove(userId: string, id: string) {
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    return this.repository.softDelete(userId, id);
  }

  @Cron(CronExpression.EVERY_MINUTE, { timeZone: 'Asia/Kolkata' })
  async scanDueReminders() {
    await this.repository.findAllDue(new Date());
  }

  nextOccurrence(base: Date, recurrence: string) {
    const next = new Date(base);
    switch (recurrence) {
      case 'DAILY':
        next.setUTCDate(next.getUTCDate() + 1);
        break;
      case 'WEEKLY':
        next.setUTCDate(next.getUTCDate() + 7);
        break;
      case 'MONTHLY':
        next.setUTCMonth(next.getUTCMonth() + 1);
        break;
      case 'BI_MONTHLY':
        next.setUTCMonth(next.getUTCMonth() + 2);
        break;
      case 'QUARTERLY':
        next.setUTCMonth(next.getUTCMonth() + 3);
        break;
      case 'BI_ANNUAL':
        next.setUTCMonth(next.getUTCMonth() + 6);
        break;
      case 'ANNUALLY':
        next.setUTCFullYear(next.getUTCFullYear() + 1);
        break;
    }
    return next;
  }
}
