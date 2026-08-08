import path from 'node:path';
import type { CwsConfig, ManifestV3 } from '../types.js';
import { loadManifest } from '../utils/manifest.js';
import {
  pathExists,
  readJsonFile,
  readTextFile,
  writeJsonFile,
  writeTextFile,
} from '../utils/fs.js';
import { bumpVersion } from '../utils/semver.js';

export async function bumpExtensionVersion(
  config: CwsConfig,
  part: 'major' | 'minor' | 'patch',
  options: { changelogEntry?: string; dryRun?: boolean } = {},
): Promise<{ from: string; to: string; manifestPath: string }> {
  const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
  const manifestPath = path.join(sourceDir, 'manifest.json');
  if (!(await pathExists(manifestPath))) {
    throw new Error(`manifest.json not found in ${sourceDir}`);
  }
  const manifest = await loadManifest(sourceDir);
  if (!manifest.version) throw new Error('manifest.version is missing');
  const next = bumpVersion(manifest.version, part);

  if (options.dryRun) {
    return { from: manifest.version, to: next, manifestPath };
  }

  const raw = await readJsonFile<ManifestV3>(manifestPath);
  raw.version = next;
  await writeJsonFile(manifestPath, raw);

  const changelogPath = path.resolve(
    process.cwd(),
    config.changelogPath ?? './CHANGELOG.md',
  );
  const entry =
    options.changelogEntry ?? `Bump extension version to ${next}`;
  await prependChangelog(changelogPath, next, entry);

  return { from: manifest.version, to: next, manifestPath };
}

async function prependChangelog(
  changelogPath: string,
  version: string,
  entry: string,
): Promise<void> {
  const date = new Date().toISOString().slice(0, 10);
  const block = `## [${version}] — ${date}\n\n- ${entry}\n\n`;
  if (await pathExists(changelogPath)) {
    const prev = await readTextFile(changelogPath);
    if (prev.startsWith('# ')) {
      const idx = prev.indexOf('\n');
      const title = prev.slice(0, idx + 1);
      const rest = prev.slice(idx + 1);
      await writeTextFile(changelogPath, `${title}\n${block}${rest.replace(/^\n*/, '')}`);
    } else {
      await writeTextFile(changelogPath, `${block}${prev}`);
    }
  } else {
    await writeTextFile(changelogPath, `# Changelog\n\n${block}`);
  }
}
