import { describe, expect, it } from 'vitest';
import { OllamaService } from './ollama.service';

describe('OllamaService', () => {
  it('reports unavailable when Ollama is not configured', async () => {
    delete process.env.OLLAMA_HOST;
    delete process.env.OLLAMA_PORT;
    const service = new OllamaService();
    await expect(service.status()).resolves.toMatchObject({ available: false });
  });

  it('rejects empty natural-language entries', async () => {
    process.env.OLLAMA_HOST = '127.0.0.1';
    process.env.OLLAMA_PORT = '11434';
    const service = new OllamaService();
    await expect(service.proposeNaturalLanguage('')).rejects.toBeDefined();
  });
});
