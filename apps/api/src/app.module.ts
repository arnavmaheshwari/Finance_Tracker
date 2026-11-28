import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PrismaService } from './prisma/prisma.service';
import { PaymentSourcesModule } from './payment-sources/payment-sources.module';
import { TransactionsModule } from './transactions/transactions.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { RemindersModule } from './reminders/reminders.module';
import { MyMoneyModule } from './my-money/my-money.module';
import { MonthlyPlanModule } from './monthly-plan/monthly-plan.module';
import { AiModule } from './ai/ai.module';
import { AppController } from './app.controller';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    AuthModule,
    UsersModule,
    PaymentSourcesModule,
    TransactionsModule,
    DashboardModule,
    RemindersModule,
    MyMoneyModule,
    MonthlyPlanModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [PrismaService],
})
export class AppModule {}
