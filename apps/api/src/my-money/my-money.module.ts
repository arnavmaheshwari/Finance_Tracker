import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';
import { MyMoneyController } from './my-money.controller';
import { MyMoneyRepository } from './my-money.repository';
import { MyMoneyService } from './my-money.service';

@Module({
  imports: [AuthModule],
  controllers: [MyMoneyController],
  providers: [MyMoneyRepository, MyMoneyService, PrismaService],
})
export class MyMoneyModule {}
