import { describe, expect, it } from 'vitest';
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
});
