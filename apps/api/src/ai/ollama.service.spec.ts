import { afterEach, describe, expect, it, vi } from 'vitest';
import { OllamaService } from './ollama.service';

describe('OllamaService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports unavailable when Ollama is not configured', async () => {
    delete process.env.OLLAMA_HOST;
    delete process.env.OLLAMA_PORT;
    const service = new OllamaService();
    await expect(service.status()).resolves.toMatchObject({ available: false });
  });

  it('checks the tags endpoint instead of generating text for status', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    process.env.OLLAMA_MODEL = 'qwen2.5:7b';
    const fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ models: [{ name: 'qwen2.5:7b' }] }), {
          status: 200,
        }),
    );
    vi.stubGlobal('fetch', fetch);
    const service = new OllamaService();

    await expect(service.status()).resolves.toMatchObject({
      available: true,
      model: 'qwen2.5:7b',
    });
    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:11434/api/tags',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('generates prose insights without forcing Ollama JSON mode', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    const fetch = vi.fn(async (_url: string, options: RequestInit) => {
      const body = JSON.parse(String(options.body));
      expect(body).not.toHaveProperty('format');
      expect(body.prompt).toContain('Indian rupees (INR)');
      expect(body.prompt).toContain('Do not use $, USD');
      return new Response(JSON.stringify({ response: 'Three insights.' }), {
        status: 200,
      });
    });
    vi.stubGlobal('fetch', fetch);
    const service = new OllamaService();

    await expect(
      service.insights({
        month: '2026-11',
        totalSpend: 100,
        categoryTotals: { NEEDS: 100 },
      }),
    ).resolves.toEqual({ insights: 'Three insights.' });
    expect(fetch).toHaveBeenCalledWith(
      'http://127.0.0.1:11434/api/generate',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('explains when Ollama insight generation times out', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new DOMException('The operation was aborted', 'AbortError');
      }),
    );
    const service = new OllamaService();

    await expect(service.insights({ month: '2026-11' })).rejects.toThrow(
      'Ollama insights timed out after 180 seconds',
    );
  });

  it('keeps strict JSON mode for transaction proposals', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    const fetch = vi.fn(async (_url: string, options: RequestInit) => {
      expect(JSON.parse(String(options.body))).toHaveProperty('format', 'json');
      return new Response(
        JSON.stringify({
          response: JSON.stringify({
            amount: 125,
            category: 'NEEDS',
            subCategory: 'Food',
            sourceName: 'UPI',
            date: '2026-11-15',
            type: 'DEBIT',
          }),
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetch);
    const service = new OllamaService();

    await expect(
      service.proposeNaturalLanguage('Spent 125 on food via UPI', '2026-12-07'),
    ).resolves.toMatchObject({
      confirmed: false,
      proposal: {
        amount: 125,
        subCategory: 'Food',
        date: '2026-11-15',
        category: 'NEEDS',
      },
    });
  });

  it('normalizes a model category of Need and honors an explicit user correction', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              response: JSON.stringify({
                amount: 10,
                category: 'WANTS',
                subCategory: 'Ice cream',
                sourceName: 'UPI',
                date: '2023-12-05',
                type: 'DEBIT',
              }),
            }),
          ),
      ),
    );
    const service = new OllamaService();

    await expect(
      service.proposeNaturalLanguage(
        'Spent ₹10 on ice cream via ICICI Bank, used UPI on 5th December. It is a Need',
        '2026-12-07',
      ),
    ).resolves.toMatchObject({
      proposal: {
        category: 'NEEDS',
        date: '2026-12-05',
      },
    });
  });

  it('uses the supplied current date when the model omits a date', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, options: RequestInit) => {
        expect(JSON.parse(String(options.body)).prompt).toContain(
          'current date is 2026-12-07',
        );
        return new Response(
          JSON.stringify({
            response: JSON.stringify({
              amount: 10,
              category: 'Need',
              subCategory: 'Food',
              sourceName: 'UPI',
              type: 'DEBIT',
            }),
          }),
        );
      }),
    );
    const service = new OllamaService();

    await expect(
      service.proposeNaturalLanguage('Spent 10 on food via UPI', '2026-12-07'),
    ).resolves.toMatchObject({
      proposal: { date: '2026-12-07', category: 'NEEDS' },
    });
  });

  it('rejects empty natural-language entries', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    const service = new OllamaService();
    await expect(service.proposeNaturalLanguage('')).rejects.toBeDefined();
  });
});
