import { logger } from './logger.js';

export function diagnoseStoreError(err: unknown, context: string): void {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  const body =
    err && typeof err === 'object' && 'response' in err
      ? JSON.stringify((err as { response?: unknown }).response)
      : '';
  const haystack = `${lower}\n${body.toLowerCase()}`;

  logger.warn(`Diagnostics for ${context}:`);

  if (haystack.includes('invalid_grant') || haystack.includes('unauthorized')) {
    logger.dim('  • OAuth refresh token may be expired or revoked — regenerate credentials.');
  }
  if (haystack.includes('403') || haystack.includes('forbidden')) {
    logger.dim(
      '  • Ensure the API is enabled and the account owns this item / has publisher access.',
    );
  }
  if (haystack.includes('404') || haystack.includes('not found')) {
    logger.dim('  • Check extensionId / publisherId / addonId / productId in config.');
  }
  if (haystack.includes('400') || haystack.includes('invalid')) {
    logger.dim('  • Package may fail store validation — run `cws pack` and `cws checklist`.');
  }
  if (haystack.includes('quota') || haystack.includes('rate')) {
    logger.dim('  • Hit API rate limits — wait and retry.');
  }
  if (haystack.includes('publish') && haystack.includes('fail')) {
    logger.dim('  • Listing fields incomplete in the developer dashboard (privacy, screenshots…).');
  }
  if (
    !haystack.includes('invalid_grant') &&
    !haystack.includes('403') &&
    !haystack.includes('404') &&
    !haystack.includes('400')
  ) {
    logger.dim('  • See docs/credentials.md and `cws reject-help` for common store issues.');
  }
}

export function toErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}
