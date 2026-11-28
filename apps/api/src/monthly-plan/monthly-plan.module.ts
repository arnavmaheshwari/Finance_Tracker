import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';
import { MonthlyPlanController } from './monthly-plan.controller';
import { MonthlyPlanRepository } from './monthly-plan.repository';
import { MonthlyPlanService } from './monthly-plan.service';

@Module({
  imports: [AuthModule],
  controllers: [MonthlyPlanController],
  providers: [MonthlyPlanRepository, MonthlyPlanService, PrismaService],
})
export class MonthlyPlanModule {}
