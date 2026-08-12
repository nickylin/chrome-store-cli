import { describe, expect, it } from 'vitest';
import { resolveManifestI18n, validateManifest } from '../src/utils/manifest.js';
import type { ManifestV3 } from '../src/types.js';
import path from 'node:path';

describe('resolveManifestI18n', () => {
  it('resolves __MSG_*__ from _locales', async () => {
    const fixture = path.join(import.meta.dirname, 'fixtures', 'dashboard-fill', 'dist');
    const manifest: ManifestV3 = {
      manifest_version: 3,
      default_locale: 'en',
      name: '__MSG_extName__',
      description: '__MSG_extDescription__',
      version: '1.0.0',
    };
    const resolved = await resolveManifestI18n(manifest, fixture);
    expect(resolved.name).toBe('FloatPopup for YouTube');
    expect(resolved.description).toContain('Auto-float on scroll');
  });
});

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
