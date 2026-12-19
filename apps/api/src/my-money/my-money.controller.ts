import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  FixedDepositUpdateInput,
  InsurancePolicyInput,
  MutualFundUpdateInput,
  MyMoneyService,
  OtherAssetInput,
} from './my-money.service';

@Controller('api/my-money')
@UseGuards(JwtAuthGuard)
export class MyMoneyController {
  constructor(private readonly service: MyMoneyService) {}

  @Get()
  overview(@Req() req: { user: { sub: string } }) {
    return this.service.overview(req.user.sub);
  }

  @Get('layout')
  getMyMoneyLayout(@Req() req: { user: { sub: string } }) {
    return this.service.getMyMoneyLayout(req.user.sub);
  }

  @Put('layout')
  saveMyMoneyLayout(
    @Req() req: { user: { sub: string } },
    @Body() body: { panelOrder: unknown },
  ) {
    return this.service.saveMyMoneyLayout(req.user.sub, body.panelOrder);
  }

  @Post('funds')
  createFund(
    @Req() req: { user: { sub: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createFund(req.user.sub, body);
  }

  @Get('funds/schemes')
  searchFundSchemes(@Query('q') query = '') {
    return this.service.searchFundSchemes(query);
  }

  @Post('funds/sync-nav')
  syncFundNav(@Req() req: { user: { sub: string } }) {
    return this.service.syncFundNav(req.user.sub);
  }

  @Get('funds/:id/nav-history')
  fundNavHistory(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.service.fundNavHistory(req.user.sub, id, refresh === 'true');
  }

  @Patch('funds/:id')
  updateFund(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: MutualFundUpdateInput,
  ) {
    return this.service.updateFund(req.user.sub, id, body);
  }

  @Delete('funds/:id')
  deleteFund(@Req() req: { user: { sub: string } }, @Param('id') id: string) {
    return this.service.deleteFund(req.user.sub, id);
  }

  @Post('deposits')
  createDeposit(
    @Req() req: { user: { sub: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createDeposit(req.user.sub, body);
  }

  @Patch('deposits/:id')
  updateDeposit(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: FixedDepositUpdateInput,
  ) {
    return this.service.updateDeposit(req.user.sub, id, body);
  }

  @Post('deposits/:id/close')
  closeDeposit(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: { accountId: string; payoutAmount: number },
  ) {
    return this.service.closeDeposit(req.user.sub, id, body);
  }

  @Post('other-assets')
  createOtherAsset(
    @Req() req: { user: { sub: string } },
    @Body() body: OtherAssetInput,
  ) {
    return this.service.createOtherAsset(req.user.sub, body);
  }

  @Patch('other-assets/:id')
  updateOtherAsset(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: OtherAssetInput,
  ) {
    return this.service.updateOtherAsset(req.user.sub, id, body);
  }

  @Delete('other-assets/:id')
  deleteOtherAsset(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
  ) {
    return this.service.deleteOtherAsset(req.user.sub, id);
  }

  @Post('insurance-policies')
  createInsurancePolicy(
    @Req() req: { user: { sub: string } },
    @Body() body: InsurancePolicyInput,
  ) {
    return this.service.createInsurancePolicy(req.user.sub, body);
  }

  @Patch('insurance-policies/:id')
  updateInsurancePolicy(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: InsurancePolicyInput,
  ) {
    return this.service.updateInsurancePolicy(req.user.sub, id, body);
  }

  @Delete('insurance-policies/:id')
  deleteInsurancePolicy(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
  ) {
    return this.service.deleteInsurancePolicy(req.user.sub, id);
  }

  @Post('accounts')
  createAccount(
    @Req() req: { user: { sub: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createAccount(req.user.sub, body);
  }

  @Patch('accounts/:id')
  updateAccount(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updateAccount(req.user.sub, id, body);
  }

  @Delete('accounts/:id')
  deleteAccount(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
  ) {
    return this.service.deleteAccount(req.user.sub, id);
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

  @Patch('transfers/:id')
  updateTransfer(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body()
    body: {
      fromAccountId: string;
      toAccountId: string;
      amount: number;
      description: string;
    },
  ) {
    return this.service.updateTransfer(req.user.sub, id, body);
  }

  @Patch('transfers/:id/cancel')
  cancelTransfer(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
  ) {
    return this.service.cancelTransfer(req.user.sub, id);
  }
}
