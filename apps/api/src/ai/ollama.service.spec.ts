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

  it('rejects empty natural-language entries', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    const service = new OllamaService();
    await expect(service.proposeNaturalLanguage('')).rejects.toBeDefined();
  });
});
