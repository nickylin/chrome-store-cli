import { describe, expect, it } from 'vitest';
import { analyzePermissions, formatPermissionsMarkdown } from '../src/core/permissions.js';

describe('analyzePermissions', () => {
  it('classifies known and host permissions', () => {
    const items = analyzePermissions({
      manifest_version: 3,
      permissions: ['storage', 'tabs'],
      host_permissions: ['https://example.com/*', '<all_urls>'],
    });
    expect(items.find((i) => i.permission === 'storage')?.risk).toBe('low');
    expect(items.find((i) => i.permission === '<all_urls>')?.risk).toBe('high');
    expect(formatPermissionsMarkdown(items)).toContain('storage');
  });
});
