import path from 'node:path';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { scanExtension } from '../src/core/scan.js';
import { createSolidPng } from '../src/utils/png.js';

describe('scanExtension', () => {
  it('flags eval usage', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'cws-scan-'));
    const ext = path.join(root, 'ext');
    await mkdir(ext, { recursive: true });
    await writeFile(
      path.join(ext, 'manifest.json'),
      JSON.stringify({
        manifest_version: 3,
        name: 'Scan',
        version: '1.0.0',
        description: 'x',
        icons: { '128': 'i.png' },
        permissions: ['storage'],
      }),
    );
    await writeFile(path.join(ext, 'i.png'), createSolidPng(128, 128));
    await writeFile(path.join(ext, 'bg.js'), 'eval("alert(1)")\n');

    const prev = process.cwd();
    process.chdir(root);
    try {
      const findings = await scanExtension({ sourceDir: './ext' });
      expect(findings.some((f) => f.code === 'remote-eval' && f.level === 'error')).toBe(
        true,
      );
    } finally {
      process.chdir(prev);
    }
  });
});
