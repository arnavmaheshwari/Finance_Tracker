import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';

const ProposedTransactionSchema = z.object({
  amount: z.coerce.number().finite().positive(),
  category: z.string().trim().max(40).optional().default('NEEDS'),
  subCategory: z
    .string()
    .trim()
    .max(100)
    .optional()
    .default('Other')
    .transform((value) => value || 'Other'),
  sourceName: z.string().trim().max(100).optional().default(''),
  date: z.string().optional(),
  type: z.string().trim().optional().default('DEBIT'),
  note: z.string().optional().default(''),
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

  async proposeNaturalLanguage(text: string, today?: string) {
    if (!text.trim())
      throw new ServiceUnavailableException('Entry text is required');
    if (!process.env.OLLAMA_HOST || !process.env.OLLAMA_PORT) {
      throw new ServiceUnavailableException(
        'Ollama host and port are not configured',
      );
    }
    const currentDate = this.validDate(today) ? today : this.todayInIst();
    const prompt =
      'Convert the entry into one JSON object with keys amount, category, subCategory, sourceName, date, type, and note. ' +
      'Return amount as a positive number. category must be exactly INVESTMENTS, NEEDS, or WANTS for expenses; ' +
      'map “need”, “needs”, “essential”, or “necessity” to NEEDS; map “want” or “wants” to WANTS; map “investment” to INVESTMENTS. ' +
      'Treat explicit user corrections about category as authoritative, even if they appear at the end of the entry. ' +
      'For income, use type CREDIT and category NEEDS (the app will store it as INCOME). Otherwise type is DEBIT. ' +
      'Use the named payment method for sourceName (for example UPI), and do not confuse it with a bank/account name. ' +
      `The current date is ${currentDate}. Use it when no date is stated; for a date without a year, use ${currentDate.slice(0, 4)}. ` +
      'Format date as YYYY-MM-DD. Do not include extra text. Entry: ' +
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
      const returnedType = parsed.type.toUpperCase();
      const type: 'DEBIT' | 'CREDIT' =
        returnedType === 'CREDIT'
          ? 'CREDIT'
          : returnedType === 'DEBIT'
            ? 'DEBIT'
            : /\b(received|income|salary|earned|credited)\b/i.test(text)
              ? 'CREDIT'
              : 'DEBIT';
      const category =
        type === 'CREDIT'
          ? 'NEEDS'
          : this.explicitCategory(text) ||
            this.normalizeCategory(parsed.category) ||
            'NEEDS';
      const date =
        this.explicitDate(text, currentDate) ||
        (this.validDate(parsed.date) ? parsed.date : currentDate);
      return {
        proposal: {
          ...parsed,
          category,
          type,
          date,
        },
        confirmed: false,
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        if (error.issues.some((issue) => issue.path.includes('amount'))) {
          throw new ServiceUnavailableException(
            'Ollama could not identify a valid amount. Include the amount in your description and try again.',
          );
        }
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

  private normalizeCategory(value: string) {
    const category = value.trim().toUpperCase();
    if (
      ['NEED', 'NEEDS', 'ESSENTIAL', 'ESSENTIALS', 'NECESSITY'].includes(
        category,
      )
    ) {
      return 'NEEDS';
    }
    if (['WANT', 'WANTS', 'DESIRE', 'DESIRES'].includes(category)) {
      return 'WANTS';
    }
    if (['INVESTMENT', 'INVESTMENTS', 'INVEST'].includes(category)) {
      return 'INVESTMENTS';
    }
    return null;
  }

  private explicitCategory(text: string) {
    const normalized = text.toLowerCase();
    const correction =
      /(?:\bit is\b|\bit's\b|\bthis is\b|\bcategory is\b|\bmark(?: it)? as\b|\bmake it\b)\s+(?:a\s+)?(need|needs|want|wants|investment|investments)\b/g;
    let match: RegExpExecArray | null;
    let category: string | null = null;
    while ((match = correction.exec(normalized)) !== null) {
      category = this.normalizeCategory(match[1]);
    }
    return category;
  }

  private explicitDate(text: string, today: string) {
    const months = [
      'january',
      'february',
      'march',
      'april',
      'may',
      'june',
      'july',
      'august',
      'september',
      'october',
      'november',
      'december',
    ];
    const monthPattern = months
      .flatMap((month) => [month, month.slice(0, 3)])
      .sort((left, right) => right.length - left.length)
      .join('|');
    const formats = [
      new RegExp(
        `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})(?:\\s+(\\d{4}))?\\b`,
        'i',
      ),
      new RegExp(
        `\\b(${monthPattern})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`,
        'i',
      ),
    ];
    for (const [index, format] of formats.entries()) {
      const match = format.exec(text);
      if (!match) continue;
      const monthName = index === 0 ? match[2] : match[1];
      const month = months.findIndex((value) =>
        value.startsWith(monthName.toLowerCase().slice(0, 3)),
      );
      const day = Number(index === 0 ? match[1] : match[2]);
      const year = Number(match[3] || today.slice(0, 4));
      const value = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      if (month >= 0 && this.validDate(value)) return value;
    }

    const numericDate = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?\b/.exec(text);
    if (numericDate) {
      const [, dayText, monthText, yearText] = numericDate;
      const value = `${yearText || today.slice(0, 4)}-${monthText.padStart(2, '0')}-${dayText.padStart(2, '0')}`;
      if (this.validDate(value)) return value;
    }
    return null;
  }

  private validDate(value?: string): value is string {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }

  private todayInIst() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const part = (type: string) =>
      parts.find((value) => value.type === type)?.value || '';
    return `${part('year')}-${part('month')}-${part('day')}`;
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
