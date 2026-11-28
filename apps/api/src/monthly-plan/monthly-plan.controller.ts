import {
  Body,
  Controller,
  Get,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MonthlyPlanInput, MonthlyPlanService } from './monthly-plan.service';

@Controller('api/monthly-plan')
@UseGuards(JwtAuthGuard)
export class MonthlyPlanController {
  constructor(private readonly service: MonthlyPlanService) {}

  @Get()
  get(@Req() req: { user: { sub: string } }, @Query('month') month?: string) {
    return this.service.get(req.user.sub, month);
  }

  @Put()
  save(
    @Req() req: { user: { sub: string } },
    @Query('month') month: string | undefined,
    @Body() body: MonthlyPlanInput,
  ) {
    return this.service.save(req.user.sub, month, body);
  }
}
