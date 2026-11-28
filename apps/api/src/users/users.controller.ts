import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UsersService } from './users.service';

@Controller('api/users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Req() req: { user: { sub: string; role: 'ADMIN' | 'USER' } }) {
    return this.users.list(req.user);
  }

  @Post()
  create(
    @Req() req: { user: { sub: string; role: 'ADMIN' | 'USER' } },
    @Body() body: { name: string; email: string; temporaryPassword: string },
  ) {
    return this.users.create(req.user, body);
  }

  @Patch(':id/deactivate')
  deactivate(
    @Req() req: { user: { sub: string; role: 'ADMIN' | 'USER' } },
    @Param('id') id: string,
  ) {
    return this.users.deactivate(req.user, id);
  }

  @Patch(':id/password')
  resetPassword(
    @Req() req: { user: { sub: string; role: 'ADMIN' | 'USER' } },
    @Param('id') id: string,
    @Body() body: { temporaryPassword: string },
  ) {
    return this.users.resetPassword(req.user, id, body.temporaryPassword);
  }
}
