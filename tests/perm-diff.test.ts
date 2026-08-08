import { describe, expect, it } from 'vitest';
import { diffPermissionLists } from '../src/core/perm-diff.js';

describe('diffPermissionLists', () => {
  it('detects added and removed permissions', () => {
    const diff = diffPermissionLists(['storage', 'tabs'], ['storage', 'activeTab']);
    expect(diff.added).toEqual(['activeTab']);
    expect(diff.removed).toEqual(['tabs']);
    expect(diff.unchanged).toEqual(['storage']);
  });
});
