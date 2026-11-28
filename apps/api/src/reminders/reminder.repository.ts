import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReminderRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.reminder.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ nextOccurrence: 'asc' }, { createdAt: 'desc' }],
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
      data: { snoozedUntil: until, nextOccurrence: until },
    });
  }

  markDone(userId: string, id: string) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null },
      data: { completedAt: new Date(), snoozedUntil: null },
    });
  }

  advance(userId: string, id: string, nextOccurrence: Date) {
    return this.prisma.reminder.updateMany({
      where: { id, userId, deletedAt: null },
      data: { nextOccurrence, snoozedUntil: null },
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
