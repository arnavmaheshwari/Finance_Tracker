import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AiController } from './ai.controller';
import { OllamaService } from './ollama.service';

@Module({
  imports: [AuthModule],
  controllers: [AiController],
  providers: [OllamaService],
})
export class AiModule {}
