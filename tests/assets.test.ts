import path from 'node:path';
import { mkdtemp, writeFile, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import {
  readImageSize,
  validateIconTransparency,
  validateManifestIcons,
  validateScreenshots,
} from '../src/core/assets.js';
import {
  analyzeIconTransparency,
  createSolidImage,
  createSolidPng,
  encodePng,
} from '../src/utils/png.js';
import { humanizeUploadResult, humanizePublishResult } from '../src/core/results.js';

function createTransparentCornerPng(size: number): Buffer {
  const img = createSolidImage(size, size, [255, 0, 0, 255]);
  for (const [x, y] of [
    [0, 0],
    [size - 1, 0],
    [0, size - 1],
    [size - 1, size - 1],
  ] as const) {
    const o = (y * size + x) * 4;
    img.data[o + 3] = 0;
  }
  return encodePng(img);
}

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

  it('warns on solid opaque icon background', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'cws-icon-solid-'));
    const file = path.join(dir, 'icon128.png');
    await writeFile(file, createSolidPng(128, 128, [37, 99, 235, 255]));
    const buf = await readFile(file);
    const analysis = analyzeIconTransparency(buf);
    expect(analysis.likelySolidBackground).toBe(true);
    const issues = await validateIconTransparency(file);
    expect(issues.some((i) => i.code === 'icon-solid-background')).toBe(true);
  });

  it('passes transparent corner icons', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'cws-icon-alpha-'));
    const file = path.join(dir, 'icon128.png');
    await writeFile(file, createTransparentCornerPng(128));
    const buf = await readFile(file);
    const analysis = analyzeIconTransparency(buf);
    expect(analysis.cornersTransparent).toBe(true);
    expect(analysis.likelySolidBackground).toBe(false);
    const issues = await validateIconTransparency(file);
    expect(issues.some((i) => i.code === 'icon-transparency-ok')).toBe(true);
  });

  it('includes transparency checks in manifest icon validation', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'cws-icon-manifest-'));
    await writeFile(path.join(dir, 'icon128.png'), createSolidPng(128, 128));
    const issues = await validateManifestIcons(dir, {
      manifest_version: 3,
      icons: { '128': 'icon128.png' },
    });
    expect(issues.some((i) => i.code === 'icon-solid-background')).toBe(true);
  });

  it('humanizes upload/publish payloads', () => {
    const up = humanizeUploadResult({ uploadState: 'SUCCESS', id: 'abc' });
    expect(up.nextSteps.some((s) => s.includes('publish'))).toBe(true);
    const pub = humanizePublishResult({ status: 'OK' }, 'TRUSTED_TESTERS');
    expect(pub.summary.toLowerCase()).toContain('publish');
  });
});
