import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { RemindersService } from './reminders.service';

describe('RemindersService', () => {
  it('advances monthly reminders in calendar months', () => {
    const service = new RemindersService({} as never);
    const next = service.nextOccurrence(
      new Date('2026-01-31T00:00:00.000Z'),
      'MONTHLY',
    );
    expect(next.getMonth()).toBe(2);
  });

  it('advances annual reminders one year', () => {
    const service = new RemindersService({} as never);
    const next = service.nextOccurrence(
      new Date('2026-11-28T00:00:00.000Z'),
      'ANNUALLY',
    );
    expect(next.getFullYear()).toBe(2027);
  });

  it('advances every-two-month reminders by two calendar months', () => {
    const service = new RemindersService({} as never);
    const next = service.nextOccurrence(
      new Date('2026-12-04T00:00:00.000Z'),
      'BI_MONTHLY',
    );
    expect(next.toISOString()).toBe('2027-02-04T00:00:00.000Z');
  });

  it('completes only the current occurrence of a recurring reminder', async () => {
    const repository = {
      findById: vi.fn(async () => ({
        id: 'reminder-1',
        recurrence: 'MONTHLY',
        nextOccurrence: new Date('2026-12-04T00:00:00.000Z'),
      })),
      advance: vi.fn(),
      markDone: vi.fn(),
    };
    const service = new RemindersService(repository as never);

    await service.done('user-1', 'reminder-1');

    expect(repository.advance).toHaveBeenCalledWith(
      'user-1',
      'reminder-1',
      new Date('2027-01-04T00:00:00.000Z'),
    );
    expect(repository.markDone).not.toHaveBeenCalled();
  });

  it('closes a one-time reminder when marked done', async () => {
    const repository = {
      findById: vi.fn(async () => ({
        id: 'reminder-1',
        recurrence: 'NONE',
      })),
      advance: vi.fn(),
      close: vi.fn(),
    };
    const service = new RemindersService(repository as never);

    await service.done('user-1', 'reminder-1');

    expect(repository.close).toHaveBeenCalledWith(
      'user-1',
      'reminder-1',
      undefined,
    );
    expect(repository.advance).not.toHaveBeenCalled();
  });

  it('returns upcoming reminders within the persistent alert window', async () => {
    const repository = {
      findAlerts: vi.fn(async (...args: [string, Date, Date]) => {
        void args;
        return [];
      }),
    };
    const service = new RemindersService(repository as never);
    const before = Date.now();

    await service.alerts('user-1');

    const [userId, now, until] = repository.findAlerts.mock.calls[0];
    expect(userId).toBe('user-1');
    expect(until.getTime() - now.getTime()).toBe(24 * 60 * 60 * 1000);
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('requires a future date when rescheduling a reminder', async () => {
    const service = new RemindersService({} as never);

    await expect(
      service.reschedule(
        'user-1',
        'reminder-1',
        new Date(Date.now() - 60_000).toISOString(),
      ),
    ).rejects.toThrow('Choose a future reminder date');
  });

  it('rejects closing notes larger than the database field', async () => {
    const repository = {
      findById: vi.fn(async () => ({
        id: 'reminder-1',
        recurrence: 'NONE',
      })),
      close: vi.fn(),
    };
    const service = new RemindersService(repository as never);

    await expect(
      service.close('user-1', 'reminder-1', 'x'.repeat(2001)),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.close).not.toHaveBeenCalled();
  });
});
