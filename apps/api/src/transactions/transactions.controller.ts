import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TransactionFilters } from './transaction.repository';
import { TransactionInput, TransactionsService } from './transactions.service';

@Controller('api/transactions')
@UseGuards(JwtAuthGuard)
export class TransactionsController {
  constructor(private readonly service: TransactionsService) {}

  @Get()
  list(
    @Req() req: { user: { sub: string } },
    @Query() query: TransactionFilters & Record<string, string>,
  ) {
    return this.service.list(req.user.sub, {
      ...query,
      minAmount: query.minAmount ? Number(query.minAmount) : undefined,
      maxAmount: query.maxAmount ? Number(query.maxAmount) : undefined,
    });
  }

  @Get('export')
  async export(
    @Req() req: { user: { sub: string } },
    @Query() query: TransactionFilters & Record<string, string>,
    @Res() res: Response,
  ) {
    const csv = await this.service.exportCsv(req.user.sub, {
      ...query,
      minAmount: query.minAmount ? Number(query.minAmount) : undefined,
      maxAmount: query.maxAmount ? Number(query.maxAmount) : undefined,
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="transactions.csv"',
    );
    res.send(csv);
  }

  @Post()
  create(
    @Req() req: { user: { sub: string } },
    @Body() body: TransactionInput,
  ) {
    return this.service.create(req.user.sub, body);
  }

  @Post('bulk')
  bulk(
    @Req() req: { user: { sub: string } },
    @Body() body: { transactions: TransactionInput[] },
  ) {
    return this.service.bulkCreate(req.user.sub, body.transactions);
  }

  @Patch(':id')
  update(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: Partial<TransactionInput>,
  ) {
    return this.service.update(req.user.sub, id, body);
  }

  @Delete(':id')
  remove(@Req() req: { user: { sub: string } }, @Param('id') id: string) {
    return this.service.remove(req.user.sub, id);
  }
}
