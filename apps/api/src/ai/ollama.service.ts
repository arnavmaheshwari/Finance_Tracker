import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';

const ProposedTransactionSchema = z.object({
  amount: z.number().positive(),
  category: z.enum(['INVESTMENTS', 'NEEDS', 'WANTS']),
  subCategory: z.string().trim().min(1).max(100),
  sourceName: z.string().trim().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(['DEBIT', 'CREDIT']),
  note: z.string().optional(),
});

const GENERATION_TIMEOUT_MS = 180_000;

@Injectable()
export class OllamaService {
  async status() {
    const model = process.env.OLLAMA_MODEL || 'qwen2.5:7b';
    try {
      const base = this.baseUrl();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      let response: Response;
      try {
        response = await fetch(`${base}/api/tags`, {
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
      if (!response.ok) {
        throw new Error(`Ollama returned HTTP ${response.status}`);
      }
      const result = (await response.json()) as {
        models?: Array<{ name?: string }>;
      };
      if (!Array.isArray(result.models)) {
        throw new Error('Ollama returned an invalid model list');
      }
      if (!result.models.some((available) => available.name === model)) {
        return {
          available: false,
          model,
          reason: `Model ${model} is not installed`,
        };
      }
      return {
        available: true,
        model,
      };
    } catch (error) {
      return {
        available: false,
        model,
        reason:
          error instanceof Error ? error.message : 'Could not reach Ollama',
      };
    }
  }

  async insights(summary: {
    month?: string;
    totalSpend?: number;
    categoryTotals?: Record<string, number>;
    topSubCategories?: Record<string, number>;
  }) {
    if (!process.env.OLLAMA_HOST || !process.env.OLLAMA_PORT) {
      throw new ServiceUnavailableException(
        'Ollama host and port are not configured',
      );
    }
    const prompt =
      `Analyze this aggregated personal-finance summary for ${summary.month || 'the current month'}. ` +
      'Do not infer identities, merchants, or raw notes. ' +
      'All monetary values are in Indian rupees (INR); do not convert them. Do not use $, USD, or another currency. ' +
      'Do not repeat numeric monetary amounts; describe patterns qualitatively because exact INR totals are displayed separately. ' +
      `Return 3 concise observations: ${JSON.stringify(summary)}`;
    try {
      return {
        insights: await this.generate(
          this.baseUrl(),
          prompt,
          GENERATION_TIMEOUT_MS,
        ),
      };
    } catch (error) {
      throw this.generationFailure(error, 'insights');
    }
  }

  async proposeNaturalLanguage(text: string) {
    if (!text.trim())
      throw new ServiceUnavailableException('Entry text is required');
    if (!process.env.OLLAMA_HOST || !process.env.OLLAMA_PORT) {
      throw new ServiceUnavailableException(
        'Ollama host and port are not configured',
      );
    }
    const prompt =
      'Convert the entry into strict JSON with keys amount, category, subCategory, sourceName, date, type, and note. ' +
      'category must be INVESTMENTS, NEEDS, or WANTS; type must be DEBIT or CREDIT; date is YYYY-MM-DD. ' +
      'Do not include extra text. Entry: ' +
      text;
    try {
      const raw = await this.generate(
        this.baseUrl(),
        prompt,
        GENERATION_TIMEOUT_MS,
        'json',
      );
      const jsonText = raw
        .replace(/^```(?:json)?/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = ProposedTransactionSchema.parse(JSON.parse(jsonText));
      return { proposal: parsed, confirmed: false };
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new ServiceUnavailableException(
          'Ollama returned an invalid transaction proposal',
        );
      }
      if (error instanceof SyntaxError) {
        throw new ServiceUnavailableException(
          'Ollama returned invalid JSON for the transaction proposal',
        );
      }
      throw this.generationFailure(error, 'transaction proposal');
    }
  }

  private baseUrl() {
    if (!process.env.OLLAMA_HOST || !process.env.OLLAMA_PORT) {
      throw new Error('Ollama is not configured');
    }
    return `http://${process.env.OLLAMA_HOST}:${process.env.OLLAMA_PORT}`;
  }

  private generationFailure(error: unknown, operation: string) {
    if (error instanceof Error && error.name === 'AbortError') {
      return new ServiceUnavailableException(
        `Ollama ${operation} timed out after ${GENERATION_TIMEOUT_MS / 1000} seconds. The model may still be loading; try again.`,
      );
    }
    return new ServiceUnavailableException(
      error instanceof Error
        ? `Ollama ${operation} failed: ${error.message}`
        : `Ollama ${operation} failed`,
    );
  }

  private async generate(
    baseUrl: string,
    prompt: string,
    timeoutMs: number,
    format?: 'json',
  ) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL || 'qwen2.5:7b',
          prompt,
          stream: false,
          ...(format ? { format } : {}),
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
      const data = (await response.json()) as { response?: string };
      if (!data.response) throw new Error('Ollama returned no response');
      return data.response;
    } finally {
      clearTimeout(timeout);
    }
  }
}
