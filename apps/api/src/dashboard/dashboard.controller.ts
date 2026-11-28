import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@Controller('api/dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get()
  get(
    @Req() req: { user: { sub: string } },
    @Query() query: { range?: string; from?: string; to?: string },
  ) {
    return this.service.getDashboard(req.user.sub, query);
  }
}
