import path from 'node:path';
import { createWriteStream } from 'node:fs';
import { finished } from 'node:stream/promises';
import archiver from 'archiver';
import fg from './glob-lite.js';
import type { PackResult } from '../types.js';
import { DEFAULT_CONFIG } from './config.js';
import { ensureDir, formatBytes, pathExists } from '../utils/fs.js';
import { loadManifest, validateManifest } from '../utils/manifest.js';
import { logger } from '../utils/logger.js';

export interface PackOptions {
  sourceDir: string;
  outPath: string;
  exclude?: string[];
  dryRun?: boolean;
}

export async function packExtension(options: PackOptions): Promise<PackResult> {
  const sourceDir = path.resolve(options.sourceDir);
  const outPath = path.resolve(options.outPath);
  const exclude = options.exclude ?? DEFAULT_CONFIG.exclude;

  if (!(await pathExists(sourceDir))) {
    throw new Error(`Source directory not found: ${sourceDir}`);
  }

  const manifest = await loadManifest(sourceDir);
  const issues = validateManifest(manifest);

  for (const issue of issues) {
    if (issue.level === 'error') {
      logger.error(issue.message);
    } else {
      logger.warn(issue.message);
    }
  }

  if (issues.some((i) => i.level === 'error')) {
    throw new Error('Manifest validation failed. Fix errors above and retry.');
  }

  // Icon dimension checks (PNG/JPEG)
  try {
    const { validateManifestIcons } = await import('./assets.js');
    const assetIssues = await validateManifestIcons(sourceDir, manifest);
    for (const issue of assetIssues) {
      if (issue.level === 'info') continue;
      if (issue.level === 'error') logger.error(issue.message);
      else logger.warn(issue.message);
    }
    if (assetIssues.some((i) => i.level === 'error')) {
      throw new Error('Icon asset validation failed. Fix icons and retry.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Icon asset')) throw err;
    // non-fatal if dynamic import fails unexpectedly
  }

  const files = await fg('**/*', {
    cwd: sourceDir,
    ignore: exclude,
    onlyFiles: true,
    dot: false,
  });

  if (files.length === 0) {
    throw new Error(`No files found to pack in ${sourceDir}`);
  }

  if (options.dryRun) {
    logger.info(`Dry run: would pack ${files.length} files into ${outPath}`);
    for (const file of files.slice(0, 20)) {
      logger.dim(`  ${file}`);
    }
    if (files.length > 20) {
      logger.dim(`  ... and ${files.length - 20} more`);
    }
    return {
      zipPath: outPath,
      sizeBytes: 0,
      fileCount: files.length,
      manifest,
    };
  }

  await ensureDir(path.dirname(outPath));

  const output = createWriteStream(outPath);
  const archive = archiver('zip', { zlib: { level: 9 } });

  archive.on('warning', (err) => {
    logger.warn(err.message);
  });

  archive.pipe(output);

  for (const file of files) {
    archive.file(path.join(sourceDir, file), { name: file });
  }

  await archive.finalize();
  await finished(output);

  const { size } = await import('node:fs/promises').then((fs) =>
    fs.stat(outPath),
  );

  logger.success(
    `Packed ${files.length} files → ${outPath} (${formatBytes(size)})`,
  );

  try {
    const { savePermissionSnapshot } = await import('./perm-diff.js');
    const snap = await savePermissionSnapshot(manifest);
    logger.dim(`Saved permission snapshot → ${snap}`);
  } catch {
    /* non-fatal */
  }

  return {
    zipPath: outPath,
    sizeBytes: size,
    fileCount: files.length,
    manifest,
  };
}
