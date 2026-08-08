import { describe, expect, it } from 'vitest';
import { isRetryableError, withRetry } from '../src/utils/retry.js';

describe('withRetry', () => {
  it('retries retryable errors then succeeds', async () => {
    let n = 0;
    const value = await withRetry(
      async () => {
        n += 1;
        if (n < 3) throw new Error('429 rate limit');
        return 'ok';
      },
      { retries: 3, minDelayMs: 1, maxDelayMs: 2 },
    );
    expect(value).toBe('ok');
    expect(n).toBe(3);
  });

  it('detects retryable errors', () => {
    expect(isRetryableError(new Error('503 temporarily unavailable'))).toBe(true);
    expect(isRetryableError(new Error('invalid_grant'))).toBe(false);
  });
});
