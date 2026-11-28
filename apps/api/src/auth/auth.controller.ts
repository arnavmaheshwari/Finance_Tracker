import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('status')
  status() {
    return this.auth.status();
  }

  @UseGuards(JwtAuthGuard)
  @Get('session')
  session(
    @Req()
    req: {
      user: { sub: string; email: string; role: 'ADMIN' | 'USER' };
    },
  ) {
    return {
      id: req.user.sub,
      email: req.user.email,
      role: req.user.role,
    };
  }

  @Post('setup')
  setup(@Body() body: { name: string; email: string; password: string }) {
    return this.auth.setupAdmin(body);
  }

  @Post('login')
  login(
    @Body()
    body: {
      email: string;
      password: string;
      rememberMe?: boolean;
    },
  ) {
    return this.auth.login(body);
  }

  @Post('refresh')
  refresh(@Body() body: { refreshToken: string }) {
    return this.auth.refresh(body.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  logout(
    @Req() req: { user: { sub: string } },
    @Body() body: { refreshToken?: string },
  ) {
    return this.auth.logout(req.user.sub, body.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('password')
  changePassword(
    @Req() req: { user: { sub: string } },
    @Body() body: { currentPassword: string; newPassword: string },
  ) {
    return this.auth.changePassword(req.user.sub, body);
  }
}
