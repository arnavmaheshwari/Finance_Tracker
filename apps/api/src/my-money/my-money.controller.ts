import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MyMoneyService } from './my-money.service';

@Controller('api/my-money')
@UseGuards(JwtAuthGuard)
export class MyMoneyController {
  constructor(private readonly service: MyMoneyService) {}

  @Get()
  overview(@Req() req: { user: { sub: string } }) {
    return this.service.overview(req.user.sub);
  }

  @Post('funds')
  createFund(
    @Req() req: { user: { sub: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createFund(req.user.sub, body);
  }

  @Post('deposits')
  createDeposit(
    @Req() req: { user: { sub: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createDeposit(req.user.sub, body);
  }

  @Post('accounts')
  createAccount(
    @Req() req: { user: { sub: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createAccount(req.user.sub, body);
  }

  @Post('transfers')
  transfer(
    @Req() req: { user: { sub: string } },
    @Body()
    body: {
      fromAccountId: string;
      toAccountId?: string;
      toPaymentSourceId?: string;
      amount: number;
      description: string;
    },
  ) {
    return this.service.transfer(req.user.sub, body);
  }
}
