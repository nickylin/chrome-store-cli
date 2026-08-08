import { logger } from './logger.js';

export interface RetryOptions {
  retries?: number;
  minDelayMs?: number;
  maxDelayMs?: number;
  label?: string;
  shouldRetry?: (err: unknown, attempt: number) => boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRetryableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('rate') ||
    lower.includes('quota') ||
    lower.includes('timeout') ||
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('fetch failed') ||
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('in_progress') ||
    lower.includes('temporarily')
  );
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const retries = options.retries ?? 3;
  const minDelay = options.minDelayMs ?? 800;
  const maxDelay = options.maxDelayMs ?? 8000;
  const shouldRetry = options.shouldRetry ?? ((err) => isRetryableError(err));

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt >= retries || !shouldRetry(err, attempt)) throw err;
      const delay = Math.min(maxDelay, minDelay * 2 ** attempt);
      const label = options.label ?? 'operation';
      logger.warn(
        `${label} failed (attempt ${attempt + 1}/${retries + 1}); retrying in ${delay}ms…`,
      );
      await sleep(delay);
    }
  }
  throw lastError;
}
