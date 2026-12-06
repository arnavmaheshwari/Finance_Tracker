import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OllamaService } from './ollama.service';

@Controller('api/ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly ollama: OllamaService) {}

  @Get('status')
  status() {
    return this.ollama.status();
  }

  @Post('insights')
  insights(
    @Body()
    body: {
      month?: string;
      totalSpend?: number;
      categoryTotals?: Record<string, number>;
      topSubCategories?: Record<string, number>;
    },
  ) {
    return this.ollama.insights(body);
  }

  @Post('propose')
  propose(@Body() body: { text: string; today?: string }) {
    return this.ollama.proposeNaturalLanguage(body.text, body.today);
  }
}
