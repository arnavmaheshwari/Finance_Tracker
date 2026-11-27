import { describe, expect, it } from 'vitest';
import { AppModule } from './app.module';

describe('AppModule', () => {
  it('loads as the API application module', () => {
    expect(AppModule).toBeDefined();
  });
});
