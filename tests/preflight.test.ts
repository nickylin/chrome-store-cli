import path from 'node:path';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { runPreflight } from '../src/core/preflight.js';
import { createSolidPng } from '../src/utils/png.js';

describe('runPreflight', () => {
  it('passes pack dry-run for a valid fixture', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'cws-preflight-'));
    const ext = path.join(root, 'ext');
    const shots = path.join(root, 'store', 'screenshots');
    await mkdir(ext, { recursive: true });
    await mkdir(shots, { recursive: true });
    await writeFile(
      path.join(ext, 'manifest.json'),
      JSON.stringify({
        manifest_version: 3,
        name: 'Preflight',
        version: '1.0.0',
        description: 'test',
        icons: { '128': 'icon.png' },
        permissions: ['storage'],
      }),
    );
    await writeFile(path.join(ext, 'icon.png'), createSolidPng(128, 128));
    await writeFile(path.join(shots, 'shot.png'), createSolidPng(640, 400));

    const prev = process.cwd();
    process.chdir(root);
    try {
      const report = await runPreflight(
        {
          sourceDir: './ext',
          screenshotsDir: './store/screenshots',
          extensionId: 'x'.repeat(32),
          publisherId: '1',
          clientId: 'c',
          clientSecret: 's',
          refreshToken: 'r',
          privacyPolicyPath: './missing-privacy.md',
          permissionsPath: './missing-perm.md',
        },
        { skipChecklist: true },
      );
      expect(report.sections.find((s) => s.name === 'pack-dry-run')?.ok).toBe(true);
      expect(report.sections.find((s) => s.name === 'assets')?.ok).toBe(true);
    } finally {
      process.chdir(prev);
    }
  });
});
