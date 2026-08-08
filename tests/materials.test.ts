import path from 'node:path';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import {
  checkMaterials,
  generateMaterials,
  translateMaterials,
} from '../src/core/materials.js';
import { syncListingLocales } from '../src/core/listing.js';
import { createSolidPng, decodePng, resizeNearest } from '../src/utils/png.js';
import { readImageSize } from '../src/core/assets.js';

describe('materials + png resize', () => {
  it('resizes PNG icons', () => {
    const src = decodePng(createSolidPng(64, 64, [255, 0, 0, 255]));
    const out = resizeNearest(src, 128, 128);
    expect(out.width).toBe(128);
    expect(out.height).toBe(128);
  });

  it('generates and checks multi-locale listing materials', { timeout: 30_000 }, async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'cws-mat-'));
    const ext = path.join(root, 'extension');
    await mkdir(path.join(ext, '_locales/en'), { recursive: true });
    await mkdir(path.join(ext, '_locales/zh_CN'), { recursive: true });
    await writeFile(
      path.join(ext, 'manifest.json'),
      JSON.stringify({
        manifest_version: 3,
        name: '__MSG_extName__',
        version: '1.0.0',
        description: '__MSG_extDescription__',
        default_locale: 'en',
      }),
    );
    await writeFile(
      path.join(ext, '_locales/en/messages.json'),
      JSON.stringify({
        extName: { message: 'Mat' },
        extDescription: { message: 'Materials test extension' },
      }),
    );
    await writeFile(
      path.join(ext, '_locales/zh_CN/messages.json'),
      JSON.stringify({
        extName: { message: '材料' },
        extDescription: { message: '材料测试扩展' },
      }),
    );

    const prev = process.cwd();
    process.chdir(root);
    try {
      const gen = await generateMaterials(
        {
          sourceDir: './extension',
          screenshotsDir: './store/screenshots',
          locales: ['en'],
          defaultLocale: 'en',
        },
        { force: true },
      );
      expect(gen.created.length).toBeGreaterThan(3);

      const icon = path.join(ext, 'icons/icon128.png');
      const size = await readImageSize(icon);
      expect(size?.width).toBe(128);

      const report = await checkMaterials({
        sourceDir: './extension',
        screenshotsDir: './store/screenshots',
        privacyPolicyPath: './store/privacy.md',
        permissionsPath: './store/permissions.md',
        locales: ['en', 'zh_CN'],
        defaultLocale: 'en',
      });
      expect(
        report.items.some((i) => i.id === 'listing-zh_CN-description'),
      ).toBe(true);

      const tr = await translateMaterials(
        {
          sourceDir: './extension',
          descriptionPath: './store/listing/en/description.md',
          defaultLocale: 'en',
          locales: ['en'],
        },
        { locales: ['zh_CN'], force: true },
      );
      expect(
        tr.created.some((p) => p.includes(`${path.sep}listing${path.sep}zh_CN`)),
      ).toBe(true);
      const text = await readFile(
        path.join(root, 'store/listing/zh_CN/description.md'),
        'utf8',
      );
      expect(text).toContain('zh_CN');

      const sync = await syncListingLocales(
        {
          sourceDir: './extension',
          locales: ['en'],
          defaultLocale: 'en',
        },
        { scaffold: true, force: true },
      );
      expect(sync.extensionLocales.map((l) => l.locale).sort()).toEqual([
        'en',
        'zh_CN',
      ]);
      expect(sync.suggestedConfig.locales).toContain('zh_CN');
      expect(sync.suggestedConfig.listing.zh_CN?.screenshotsDir).toContain(
        'zh_CN',
      );
    } finally {
      process.chdir(prev);
    }
  });
});
