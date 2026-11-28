import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReminderRepository } from './reminder.repository';
import { RemindersController } from './reminders.controller';
import { RemindersService } from './reminders.service';

@Module({
  imports: [AuthModule],
  controllers: [RemindersController],
  providers: [ReminderRepository, RemindersService, PrismaService],
})
export class RemindersModule {}
