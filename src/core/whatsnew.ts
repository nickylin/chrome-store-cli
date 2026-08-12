import path from 'node:path';
import type { CwsConfig } from '../types.js';
import { pathExists, readTextFile, writeTextFile } from '../utils/fs.js';

export interface WhatsNewResult {
  version?: string;
  text: string;
  truncated: boolean;
  source: string;
}

/** Chrome "What's new" practical limit ~1000 chars (stay conservative). */
export async function extractWhatsNew(
  config: CwsConfig,
  options: { maxLength?: number; version?: string; cwd?: string } = {},
): Promise<WhatsNewResult> {
  const maxLength = options.maxLength ?? 1000;
  const cwd = options.cwd ?? process.cwd();
  const changelogPath = path.resolve(
    cwd,
    config.changelogPath ?? './CHANGELOG.md',
  );
  if (!(await pathExists(changelogPath))) {
    throw new Error(`Changelog not found: ${changelogPath}`);
  }
  const raw = await readTextFile(changelogPath);
  const block = pickLatestChangelogBlock(raw, options.version);
  if (!block) {
    throw new Error('Could not find a changelog version section');
  }

  let text = block.body
    .split(/\r?\n/)
    .map((l) => l.replace(/^#+\s*/, '').replace(/^[-*]\s+/, '• ').trim())
    .filter((l) => l && !l.startsWith('<'))
    .join('\n')
    .trim();

  let truncated = false;
  if (text.length > maxLength) {
    text = `${text.slice(0, maxLength - 1)}…`;
    truncated = true;
  }

  return {
    version: block.version,
    text,
    truncated,
    source: changelogPath,
  };
}

export async function writeWhatsNewFile(
  config: CwsConfig,
  outPath?: string,
): Promise<{ file: string; result: WhatsNewResult }> {
  const result = await extractWhatsNew(config);
  const file = path.resolve(
    process.cwd(),
    outPath ?? './store/whats-new.txt',
  );
  await writeTextFile(file, result.text + '\n');
  return { file, result };
}

function pickLatestChangelogBlock(
  markdown: string,
  version?: string,
): { version: string; body: string } | undefined {
  const parts = markdown.split(/^##\s+/m).slice(1);
  const blocks = parts
    .map((part) => {
      const nl = part.indexOf('\n');
      const heading = (nl === -1 ? part : part.slice(0, nl)).trim();
      const body = (nl === -1 ? '' : part.slice(nl + 1)).trim();
      const verMatch = heading.match(/\[?v?([^\]\s]+)\]?/);
      return {
        version: verMatch?.[1] ?? heading,
        body,
      };
    })
    .filter((b) => b.version);

  if (!blocks.length) return undefined;
  if (version) {
    return blocks.find(
      (b) => b.version === version || b.version === `v${version}`,
    );
  }
  return blocks[0];
}
