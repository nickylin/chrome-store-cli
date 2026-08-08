import { describe, expect, it } from 'vitest';
import { searchRejectHelp } from '../src/core/reject-help/db.js';

describe('searchRejectHelp', () => {
  it('returns all when no query', () => {
    expect(searchRejectHelp().length).toBeGreaterThan(5);
  });

  it('filters by keyword', () => {
    const hits = searchRejectHelp('privacy');
    expect(hits.some((h) => h.id === 'privacy-policy')).toBe(true);
  });
});
