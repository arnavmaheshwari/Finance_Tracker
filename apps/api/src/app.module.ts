import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { PrismaService } from './prisma/prisma.service';
import { PaymentSourcesModule } from './payment-sources/payment-sources.module';
import { TransactionsModule } from './transactions/transactions.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    AuthModule,
    UsersModule,
    PaymentSourcesModule,
    TransactionsModule,
  ],
  providers: [PrismaService],
})
export class AppModule {}
