import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReminderRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.reminder.findMany({
      where: { userId, deletedAt: null, completedAt: null },
      orderBy: [{ nextOccurrence: 'asc' }, { createdAt: 'desc' }],
    });
  }

  findClosed(userId: string) {
    return this.prisma.reminder.findMany({
      where: { userId, deletedAt: null, completedAt: { not: null } },
      orderBy: [{ completedAt: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  findAlerts(userId: string, now: Date, until: Date) {
    return this.prisma.reminder.findMany({
      where: {
        userId,
        deletedAt: null,
        completedAt: null,
        nextOccurrence: { lte: until },
        AND: [
          {
            OR: [
              { alertSnoozedUntil: null },
              { alertSnoozedUntil: { lte: now } },
            ],
          },
          {
            OR: [
              { nextOccurrence: { lt: now } },
              { alertAcknowledgedAt: null },
            ],
          },
        ],
      },
      orderBy: { nextOccurrence: 'asc' },
    });
  }

  findDue(userId: string, now: Date) {
    return this.prisma.reminder.findMany({
      where: {
        userId,
        deletedAt: null,
        completedAt: null,
        nextOccurrence: { lte: now },
      },
      orderBy: { nextOccurrence: 'asc' },
    });
  }

  findAllDue(now: Date) {
    return this.prisma.reminder.findMany({
      where: {
        deletedAt: null,
        completedAt: null,
        nextOccurrence: { lte: now },
      },
    });
  }

  setSnooze(userId: string, id: string, until: Date) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null },
      data: {
        snoozedUntil: until,
        nextOccurrence: until,
        alertAcknowledgedAt: null,
        alertSnoozedUntil: null,
      },
    });
  }

  markDone(userId: string, id: string) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null },
      data: {
        completedAt: new Date(),
        snoozedUntil: null,
        alertSnoozedUntil: null,
      },
    });
  }

  advance(userId: string, id: string, nextOccurrence: Date) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null },
      data: {
        nextOccurrence,
        snoozedUntil: null,
        alertAcknowledgedAt: null,
        alertSnoozedUntil: null,
      },
    });
  }

  acknowledgeAlert(userId: string, id: string) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null, completedAt: null },
      data: { alertAcknowledgedAt: new Date(), alertSnoozedUntil: null },
    });
  }

  snoozeAlert(userId: string, id: string, until: Date) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null, completedAt: null },
      data: { alertSnoozedUntil: until },
    });
  }

  reschedule(userId: string, id: string, date: Date) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null, completedAt: null },
      data: {
        date,
        nextOccurrence: date,
        snoozedUntil: null,
        alertAcknowledgedAt: null,
        alertSnoozedUntil: null,
      },
    });
  }

  close(userId: string, id: string, closingNotes?: string) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null, completedAt: null },
      data: {
        completedAt: new Date(),
        closingNotes: closingNotes?.trim() || null,
        snoozedUntil: null,
        alertSnoozedUntil: null,
      },
    });
  }

  findById(userId: string, id: string) {
    return this.prisma.reminder.findFirst({
      where: { id, userId, deletedAt: null },
    });
  }

  create(userId: string, data: Record<string, unknown>) {
    return this.prisma.reminder.create({
      data: { userId, ...(data as object) } as never,
    });
  }

  update(userId: string, id: string, data: Record<string, unknown>) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null },
      data,
    });
  }

  softDelete(userId: string, id: string) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }
}
