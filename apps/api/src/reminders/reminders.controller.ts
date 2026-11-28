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
import { ReminderInput, RemindersService } from './reminders.service';

@Controller('api/reminders')
@UseGuards(JwtAuthGuard)
export class RemindersController {
  constructor(private readonly service: RemindersService) {}

  @Get()
  list(@Req() req: { user: { sub: string } }) {
    return this.service.list(req.user.sub);
  }

  @Get('due')
  due(@Req() req: { user: { sub: string } }) {
    return this.service.due(req.user.sub);
  }

  @Post()
  create(@Req() req: { user: { sub: string } }, @Body() body: ReminderInput) {
    return this.service.create(req.user.sub, body);
  }

  @Patch(':id')
  update(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: Partial<ReminderInput>,
  ) {
    return this.service.update(req.user.sub, id, body);
  }

  @Patch(':id/snooze')
  snooze(
    @Req() req: { user: { sub: string } },
    @Param('id') id: string,
    @Body() body: { until: string },
  ) {
    return this.service.snooze(req.user.sub, id, body.until);
  }

  @Patch(':id/done')
  done(@Req() req: { user: { sub: string } }, @Param('id') id: string) {
    return this.service.done(req.user.sub, id);
  }

  @Delete(':id')
  remove(@Req() req: { user: { sub: string } }, @Param('id') id: string) {
    return this.service.remove(req.user.sub, id);
  }
}
