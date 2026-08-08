import path from 'node:path';
import { mkdtemp, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { readImageSize, validateManifestIcons, validateScreenshots } from '../src/core/assets.js';
import { createSolidPng } from '../src/utils/png.js';
import { humanizeUploadResult, humanizePublishResult } from '../src/core/results.js';

describe('assets + results', () => {
  it('reads PNG dimensions', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'cws-assets-'));
    const file = path.join(dir, 'icon.png');
    await writeFile(file, createSolidPng(128, 128));
    const size = await readImageSize(file);
    expect(size?.width).toBe(128);
    expect(size?.height).toBe(128);
  });

  it('validates icon size mismatch', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'cws-icon-'));
    await writeFile(path.join(dir, 'icon.png'), createSolidPng(16, 16));
    const issues = await validateManifestIcons(dir, {
      manifest_version: 3,
      icons: { '128': 'icon.png' },
    });
    expect(issues.some((i) => i.code === 'icon-size-mismatch' && i.level === 'error')).toBe(
      true,
    );
  });

  it('accepts valid store screenshots', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'cws-shot-'));
    const shots = path.join(dir, 'shots');
    await mkdir(shots);
    await writeFile(path.join(shots, 'a.png'), createSolidPng(1280, 800));
    const issues = await validateScreenshots({ screenshotsDir: shots }, dir);
    expect(issues.some((i) => i.code === 'screenshot-ok')).toBe(true);
    expect(issues.some((i) => i.level === 'error')).toBe(false);
  });

  it('humanizes upload/publish payloads', () => {
    const up = humanizeUploadResult({ uploadState: 'SUCCESS', id: 'abc' });
    expect(up.nextSteps.some((s) => s.includes('publish'))).toBe(true);
    const pub = humanizePublishResult({ status: 'OK' }, 'TRUSTED_TESTERS');
    expect(pub.summary.toLowerCase()).toContain('publish');
  });
});
