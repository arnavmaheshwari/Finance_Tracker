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

  closed(userId: string) {
    return this.repository.findClosed(userId);
  }

  alerts(userId: string) {
    const now = new Date();
    return this.repository.findAlerts(
      userId,
      now,
      new Date(now.getTime() + 24 * 60 * 60 * 1000),
    );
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
      ...(date
        ? {
            date,
            nextOccurrence: date,
            snoozedUntil: null,
            alertAcknowledgedAt: null,
            alertSnoozedUntil: null,
          }
        : {}),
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

  async done(userId: string, id: string, closingNotes?: string) {
    this.validateClosingNotes(closingNotes);
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    if (existing.recurrence === 'NONE') {
      return this.repository.close(userId, id, closingNotes);
    }
    return this.repository.advance(
      userId,
      id,
      this.nextOccurrence(existing.nextOccurrence, existing.recurrence),
    );
  }

  async close(userId: string, id: string, closingNotes?: string) {
    this.validateClosingNotes(closingNotes);
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    return this.repository.close(userId, id, closingNotes);
  }

  async acknowledgeAlert(userId: string, id: string) {
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    return this.repository.acknowledgeAlert(userId, id);
  }

  async snoozeAlert(userId: string, id: string, until: string) {
    const date = new Date(until);
    if (Number.isNaN(date.getTime()) || date <= new Date()) {
      throw new BadRequestException('Choose a future reminder time');
    }
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    return this.repository.snoozeAlert(userId, id, date);
  }

  async reschedule(userId: string, id: string, date: string) {
    const nextDate = new Date(date);
    if (Number.isNaN(nextDate.getTime()) || nextDate <= new Date()) {
      throw new BadRequestException('Choose a future reminder date');
    }
    const existing = await this.repository.findById(userId, id);
    if (!existing) throw new BadRequestException('Reminder not found');
    return this.repository.reschedule(userId, id, nextDate);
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

  private validateClosingNotes(notes?: string) {
    if (notes !== undefined && typeof notes !== 'string') {
      throw new BadRequestException('Closing notes must be text');
    }
    if (notes && notes.length > 2000) {
      throw new BadRequestException(
        'Closing notes must be 2000 characters or fewer',
      );
    }
  }
}
