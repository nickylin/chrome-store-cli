import path from 'node:path';
import { readdir, readFile, stat } from 'node:fs/promises';
import type { CwsConfig, ManifestV3 } from '../types.js';
import { pathExists } from '../utils/fs.js';
import {
  analyzeIconTransparency,
  ICON_TRANSPARENCY_MESSAGE,
  readPngColorType,
} from '../utils/png.js';

export interface AssetIssue {
  level: 'error' | 'warn' | 'info';
  code: string;
  message: string;
  path?: string;
}

export interface ImageSize {
  width: number;
  height: number;
  format: 'png' | 'jpeg' | 'unknown';
}

const STORE_SCREENSHOT_SIZES = [
  { width: 1280, height: 800 },
  { width: 640, height: 400 },
];

const MANIFEST_ICON_SIZES = ['16', '32', '48', '128'] as const;

export async function validateIconTransparency(
  filePath: string,
): Promise<AssetIssue[]> {
  const issues: AssetIssue[] = [];
  const buf = await readFile(filePath);
  const colorType = readPngColorType(buf);

  if (colorType === null) {
    issues.push({
      level: 'warn',
      code: 'icon-not-png',
      message: `Could not read PNG color type for ${path.basename(filePath)}`,
      path: filePath,
    });
    return issues;
  }

  if (colorType !== 6) {
    issues.push({
      level: 'warn',
      code: 'icon-no-alpha-channel',
      message: `${path.basename(filePath)} is RGB PNG (no alpha channel). ${ICON_TRANSPARENCY_MESSAGE}`,
      path: filePath,
    });
    return issues;
  }

  const analysis = analyzeIconTransparency(buf);
  if (analysis.likelySolidBackground) {
    issues.push({
      level: 'warn',
      code: 'icon-solid-background',
      message: `${path.basename(filePath)} looks like a solid opaque tile (corners + center filled). ${ICON_TRANSPARENCY_MESSAGE}`,
      path: filePath,
    });
  } else if (analysis.cornersTransparent) {
    issues.push({
      level: 'info',
      code: 'icon-transparency-ok',
      message: `${path.basename(filePath)} has transparent corners (RGBA)`,
      path: filePath,
    });
  } else {
    issues.push({
      level: 'info',
      code: 'icon-transparency-ok',
      message: `${path.basename(filePath)} uses RGBA with non-solid background sampling`,
      path: filePath,
    });
  }

  return issues;
}

/** Read PNG/JPEG dimensions without external deps */
export async function readImageSize(filePath: string): Promise<ImageSize | null> {
  const buf = await readFile(filePath);
  if (buf.length < 24) return null;

  // PNG signature
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    // IHDR at byte 16
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { width, height, format: 'png' };
  }

  // JPEG SOF0/SOF2 scan
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset < buf.length - 8) {
      if (buf[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buf[offset + 1]!;
      if (marker === 0xc0 || marker === 0xc2) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        return { width, height, format: 'jpeg' };
      }
      const length = buf.readUInt16BE(offset + 2);
      offset += 2 + length;
    }
  }

  return { width: 0, height: 0, format: 'unknown' };
}

export async function validateManifestIcons(
  sourceDir: string,
  manifest: ManifestV3,
): Promise<AssetIssue[]> {
  const issues: AssetIssue[] = [];
  const icons = manifest.icons ?? {};

  if (!icons['128']) {
    issues.push({
      level: 'error',
      code: 'icon-128-missing',
      message: 'manifest.icons["128"] is required by Chrome Web Store',
    });
    return issues;
  }

  for (const [sizeKey, rel] of Object.entries(icons)) {
    const abs = path.resolve(sourceDir, rel);
    if (!(await pathExists(abs))) {
      issues.push({
        level: 'error',
        code: 'icon-file-missing',
        message: `Icon file missing for size ${sizeKey}: ${rel}`,
        path: abs,
      });
      continue;
    }

    const expected = Number(sizeKey);
    if (!Number.isFinite(expected)) continue;

    const dims = await readImageSize(abs);
    if (!dims || dims.format === 'unknown') {
      issues.push({
        level: 'warn',
        code: 'icon-unreadable',
        message: `Could not read dimensions for icon ${rel} (use PNG/JPEG)`,
        path: abs,
      });
      continue;
    }

    if (dims.width !== expected || dims.height !== expected) {
      issues.push({
        level: dims.width === 128 || expected === 128 ? 'error' : 'warn',
        code: 'icon-size-mismatch',
        message: `Icon ${rel} is ${dims.width}x${dims.height}, expected ${expected}x${expected}`,
        path: abs,
      });
    } else {
      issues.push({
        level: 'info',
        code: 'icon-ok',
        message: `Icon ${sizeKey}: ${rel} (${dims.width}x${dims.height})`,
        path: abs,
      });
    }

    if (
      MANIFEST_ICON_SIZES.includes(sizeKey as (typeof MANIFEST_ICON_SIZES)[number]) &&
      dims?.format === 'png'
    ) {
      issues.push(...(await validateIconTransparency(abs)));
    }
  }

  return issues;
}

export async function validateScreenshots(
  config: CwsConfig,
  cwd = process.cwd(),
): Promise<AssetIssue[]> {
  const issues: AssetIssue[] = [];
  const dir = path.resolve(cwd, config.screenshotsDir ?? './store/screenshots');

  if (!(await pathExists(dir))) {
    issues.push({
      level: 'warn',
      code: 'screenshots-dir-missing',
      message: `Screenshots directory not found: ${dir}`,
      path: dir,
    });
    return issues;
  }

  const entries = await readdir(dir);
  const images = entries.filter((f) =>
    /\.(png|jpe?g)$/i.test(f),
  );

  if (images.length === 0) {
    issues.push({
      level: 'warn',
      code: 'screenshots-empty',
      message: `No PNG/JPEG screenshots in ${dir}`,
      path: dir,
    });
    return issues;
  }

  let validCount = 0;
  for (const file of images) {
    const abs = path.join(dir, file);
    const fileStat = await stat(abs);
    if (!fileStat.isFile()) continue;

    const dims = await readImageSize(abs);
    if (!dims || dims.format === 'unknown') {
      issues.push({
        level: 'warn',
        code: 'screenshot-unreadable',
        message: `Could not read ${file}`,
        path: abs,
      });
      continue;
    }

    const ok = STORE_SCREENSHOT_SIZES.some(
      (s) => s.width === dims.width && s.height === dims.height,
    );
    if (!ok) {
      issues.push({
        level: 'error',
        code: 'screenshot-size-invalid',
        message: `${file} is ${dims.width}x${dims.height}; store requires 1280x800 or 640x400`,
        path: abs,
      });
    } else {
      validCount += 1;
      issues.push({
        level: 'info',
        code: 'screenshot-ok',
        message: `${file}: ${dims.width}x${dims.height}`,
        path: abs,
      });
    }
  }

  if (validCount === 0) {
    issues.push({
      level: 'error',
      code: 'screenshots-none-valid',
      message: 'No screenshots match required store sizes (1280x800 or 640x400)',
      path: dir,
    });
  } else if (validCount < 1) {
    issues.push({
      level: 'warn',
      code: 'screenshots-few',
      message: 'At least one valid screenshot is required for listing',
    });
  }

  return issues;
}

export async function checkPrivacyPolicyUrl(
  url?: string,
): Promise<AssetIssue[]> {
  if (!url) return [];
  const issues: AssetIssue[] = [];

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') {
      issues.push({
        level: 'warn',
        code: 'privacy-url-http',
        message: `Privacy policy URL should use HTTPS: ${url}`,
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
      });
      if (!res.ok) {
        // Some hosts reject HEAD — try GET
        const getRes = await fetch(url, {
          method: 'GET',
          redirect: 'follow',
          signal: controller.signal,
          headers: { Range: 'bytes=0-0' },
        });
        if (!getRes.ok) {
          issues.push({
            level: 'error',
            code: 'privacy-url-unreachable',
            message: `Privacy policy URL returned ${getRes.status}: ${url}`,
          });
        } else {
          issues.push({
            level: 'info',
            code: 'privacy-url-ok',
            message: `Privacy policy URL reachable: ${url}`,
          });
        }
      } else {
        issues.push({
          level: 'info',
          code: 'privacy-url-ok',
          message: `Privacy policy URL reachable: ${url}`,
        });
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    issues.push({
      level: 'error',
      code: 'privacy-url-error',
      message: `Privacy policy URL check failed: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  return issues;
}

export async function validateStoreAssets(
  config: CwsConfig,
  options: { checkPrivacyUrl?: boolean; cwd?: string } = {},
): Promise<AssetIssue[]> {
  const cwd = options.cwd ?? process.cwd();
  const sourceDir = path.resolve(cwd, config.sourceDir ?? './dist');
  const issues: AssetIssue[] = [];

  if (await pathExists(path.join(sourceDir, 'manifest.json'))) {
    const { loadManifest } = await import('../utils/manifest.js');
    const manifest = await loadManifest(sourceDir);
    issues.push(...(await validateManifestIcons(sourceDir, manifest)));
  }

  issues.push(...(await validateScreenshots(config, cwd)));

  if (options.checkPrivacyUrl !== false && config.privacyPolicyUrl) {
    issues.push(...(await checkPrivacyPolicyUrl(config.privacyPolicyUrl)));
  }

  return issues;
}
