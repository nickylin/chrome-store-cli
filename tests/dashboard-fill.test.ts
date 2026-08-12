import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildDashboardFill,
  parsePermissionsMarkdown,
} from '../src/core/dashboard-fill.js';
import type { CwsConfig, ManifestV3 } from '../src/types.js';

const FIXTURE = path.join(import.meta.dirname, 'fixtures', 'dashboard-fill');

describe('parsePermissionsMarkdown', () => {
  it('extracts custom justification per permission', () => {
    const md = `# Permissions

### \`storage\` (LOW · storage)

Saves user prefs locally via chrome.storage.sync.

### \`https://www.youtube.com/*\` (HIGH · host)

Content script for YouTube watch pages only.
`;
    const map = parsePermissionsMarkdown(md);
    expect(map.get('storage')).toContain('chrome.storage.sync');
    expect(map.get('https://www.youtube.com/*')).toContain('Content script');
  });
});

describe('buildDashboardFill', () => {
  const manifest: ManifestV3 = {
    manifest_version: 3,
    name: 'FloatPopup for YouTube',
    version: '1.0.0',
    description:
      'YouTube Video Popup & Floating Player. Auto-float on scroll, drag & resize, full CC subtitles.',
    permissions: ['storage'],
    host_permissions: ['https://www.youtube.com/*'],
  };

  const config: CwsConfig = {
    sourceDir: './dist',
    permissionsPath: './store/permissions.md',
    privacyPolicyPath: './store/privacy.md',
    privacyPolicyUrl: 'https://example.com/privacy/',
    changelogPath: './CHANGELOG.md',
    defaultLocale: 'en',
    locales: ['en'],
    listing: {
      en: {
        name: 'FloatPopup for YouTube',
        shortDescription:
          'Auto-float YouTube video when scrolling. Drag, resize, full subtitles.',
      },
    },
  };

  it('includes all dashboard sections with single purpose English text', async () => {
    const result = await buildDashboardFill(config, manifest, {
      cwd: FIXTURE,
    });
    expect(result.text).toContain('=== SINGLE PURPOSE (short) ===');
    expect(result.text).toContain('=== SINGLE PURPOSE (detailed) ===');
    expect(result.text).toContain('Auto-float YouTube video when scrolling');
    expect(result.text).toContain('=== PERMISSION: storage ===');
    expect(result.text).toContain('chrome.storage.sync');
    expect(result.text).toContain('=== PERMISSION: https://www.youtube.com/* ===');
    expect(result.text).toContain('Content script');
    expect(result.text).toContain('=== PRIVACY / DATA USAGE ===');
    expect(result.text).toContain('does not collect');
    expect(result.text).toContain('=== PRIVACY POLICY URL ===');
    expect(result.text).toContain('https://example.com/privacy/');
    expect(result.text).toContain('=== REVIEWER NOTES ===');
    expect(result.text).toContain("What's new:");
    expect(result.text).toContain('=== SHORT DESCRIPTION (132 char limit) ===');
    expect(result.text).toContain('(70/132 characters — OK)');
    expect(result.text).toContain('=== POLICY REFERENCES ===');
    expect(result.text).toContain(
      'https://developer.chrome.com/docs/webstore/program-policies/policies',
    );
  });

  it('warns when short description exceeds 132 characters', async () => {
    const longConfig: CwsConfig = {
      ...config,
      listing: {
        en: {
          shortDescription: 'x'.repeat(140),
        },
      },
    };
    const result = await buildDashboardFill(longConfig, manifest, {
      cwd: FIXTURE,
    });
    expect(result.warnings.some((w) => w.includes('exceeds 132'))).toBe(true);
    expect(result.text).toContain('OVER LIMIT');
  });
});
