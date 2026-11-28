import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  status() {
    return {
      name: 'Finance Tracker API',
      status: 'ok',
      apiBase: '/api',
      health: '/api/auth/status',
    };
  }
}
