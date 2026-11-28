import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentSourcesService } from './payment-sources.service';

@Controller('api/payment-sources')
@UseGuards(JwtAuthGuard)
export class PaymentSourcesController {
  constructor(private readonly service: PaymentSourcesService) {}

  @Get()
  list(@Req() req: { user: { sub: string } }) {
    return this.service.list(req.user.sub);
  }

  @Post()
  create(
    @Req() req: { user: { sub: string } },
    @Body()
    body: {
      name: string;
      type: string;
      metadata?: string;
      currentBalance?: number;
      creditLimit?: number;
    },
  ) {
    return this.service.create(req.user.sub, body);
  }

  @Patch(':id')
  update(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      type?: string;
      metadata?: string;
      currentBalance?: number;
      creditLimit?: number;
    },
  ) {
    return this.service.update(req.user.sub, id, body);
  }

  @Delete(':id')
  remove(@Req() req: { user: { sub: string } }, @Param('id') id: string) {
    return this.service.remove(req.user.sub, id);
  }
}
