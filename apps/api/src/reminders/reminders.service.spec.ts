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
      markDone: vi.fn(),
    };
    const service = new RemindersService(repository as never);

    await service.done('user-1', 'reminder-1');

    expect(repository.markDone).toHaveBeenCalledWith('user-1', 'reminder-1');
    expect(repository.advance).not.toHaveBeenCalled();
  });
});
