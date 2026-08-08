import path from 'node:path';
import type { CwsConfig, ManifestV3, StoreName } from '../types.js';
import {
  ensureDir,
  pathExists,
  readJsonFile,
  writeJsonFile,
} from '../utils/fs.js';

export interface AdaptResult {
  store: StoreName;
  outDir: string;
  changes: string[];
}

export async function adaptManifestForStore(
  config: CwsConfig,
  store: Exclude<StoreName, 'chrome'>,
  options: { outDir?: string; geckoId?: string } = {},
): Promise<AdaptResult> {
  const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
  const manifestPath = path.join(sourceDir, 'manifest.json');
  if (!(await pathExists(manifestPath))) {
    throw new Error(`manifest.json not found in ${sourceDir}`);
  }

  const manifest = await readJsonFile<ManifestV3>(manifestPath);
  const changes: string[] = [];
  const next: ManifestV3 = structuredClone(manifest);

  if (store === 'firefox') {
    const geckoId =
      options.geckoId ||
      config.firefox?.addonId ||
      next.browser_specific_settings?.gecko?.id;
    if (!geckoId) {
      throw new Error(
        'Firefox adapt requires gecko id (config.firefox.addonId or --gecko-id)',
      );
    }
    next.browser_specific_settings = {
      ...(next.browser_specific_settings ?? {}),
      gecko: {
        ...(next.browser_specific_settings?.gecko ?? {}),
        id: geckoId,
        strict_min_version:
          next.browser_specific_settings?.gecko?.strict_min_version ?? '109.0',
      },
    };
    changes.push(`Set browser_specific_settings.gecko.id = ${geckoId}`);

    // Firefox prefers background.scripts in some cases; keep service_worker but warn via changes
    if (next.background?.service_worker && !next.background.scripts) {
      changes.push(
        'Kept background.service_worker (Firefox 109+ MV3). Verify compatibility.',
      );
    }

    // Remove Chrome-only keys that often break AMO validation
    for (const key of ['key', 'oauth2', 'update_url'] as const) {
      if (key in next) {
        delete next[key];
        changes.push(`Removed Chrome-specific field: ${key}`);
      }
    }
  }

  if (store === 'edge') {
    // Edge is Chromium — mostly compatible; strip update_url if present
    if ('update_url' in next) {
      delete next.update_url;
      changes.push('Removed update_url for Edge package');
    }
    changes.push('Edge uses Chromium MV3 — manifest largely unchanged');
  }

  const outDir = path.resolve(
    process.cwd(),
    options.outDir ?? `./.cws/adapt/${store}`,
  );
  await ensureDir(outDir);

  // Copy is shallow: write adapted manifest; instruct user to point sourceDir or copy assets
  // For usability, copy all files from source via fs-extra
  const fs = await import('fs-extra');
  await fs.copy(sourceDir, outDir, {
    overwrite: true,
    filter: (src) => !src.includes(`${path.sep}node_modules${path.sep}`),
  });
  await writeJsonFile(path.join(outDir, 'manifest.json'), next);

  return { store, outDir, changes };
}
