import { describe, expect, it } from 'vitest';
import { APP_NAME } from './index';

describe('shared constants', () => {
  it('provides the application name', () => {
    expect(APP_NAME).toBe('Finance Tracker');
  });
});
