import { describe, expect, it } from 'vitest';
import { validateManifest } from '../src/utils/manifest.js';
import type { ManifestV3 } from '../src/types.js';

describe('validateManifest', () => {
  it('accepts a minimal valid MV3 manifest', () => {
    const manifest: ManifestV3 = {
      manifest_version: 3,
      name: 'Demo',
      version: '1.0.0',
      description: 'A demo extension',
      icons: { '128': 'icon128.png' },
    };
    const issues = validateManifest(manifest);
    expect(issues.filter((i) => i.level === 'error')).toHaveLength(0);
  });

  it('errors when manifest_version is not 3', () => {
    const issues = validateManifest({
      manifest_version: 2,
      name: 'Legacy',
      version: '1.0',
    });
    expect(issues.some((i) => i.level === 'error' && i.message.includes('manifest_version'))).toBe(
      true,
    );
  });

  it('warns on broad host permissions', () => {
    const issues = validateManifest({
      manifest_version: 3,
      name: 'Wide',
      version: '1.0.0',
      host_permissions: ['<all_urls>'],
    });
    expect(issues.some((i) => i.message.includes('Broad host permissions'))).toBe(true);
  });
});
