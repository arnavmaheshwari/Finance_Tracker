import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentSourceRepository } from './payment-source.repository';
import { PaymentSourcesController } from './payment-sources.controller';
import { PaymentSourcesService } from './payment-sources.service';

@Module({
  imports: [AuthModule],
  controllers: [PaymentSourcesController],
  providers: [PaymentSourceRepository, PaymentSourcesService, PrismaService],
})
export class PaymentSourcesModule {}
