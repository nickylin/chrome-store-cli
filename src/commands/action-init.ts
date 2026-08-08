import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Command } from 'commander';
import { copyFile, ensureDir, pathExists, readTextFile, writeTextFile } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function registerActionInitCommand(program: Command): void {
  program
    .command('action-init')
    .description('Generate a GitHub Action workflow for pack/upload/publish on tag')
    .option('-o, --out <path>', 'Output path', '.github/workflows/cws-publish.yml')
    .option('-f, --force', 'Overwrite existing file', false)
    .action(async (options: { out?: string; force?: boolean }) => {
      try {
        await runActionInit(options);
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });
}

async function runActionInit(options: { out?: string; force?: boolean }): Promise<void> {
  const outPath = path.resolve(process.cwd(), options.out ?? '.github/workflows/cws-publish.yml');
  if ((await pathExists(outPath)) && !options.force) {
    logger.warn(`${outPath} already exists. Use --force to overwrite.`);
    return;
  }

  const candidates = [
    path.resolve(__dirname, '../../templates/github-action.yml'),
    path.resolve(__dirname, '../../../templates/github-action.yml'),
    path.resolve(process.cwd(), 'templates/github-action.yml'),
  ];
  let templatePath: string | undefined;
  for (const c of candidates) {
    if (await pathExists(c)) {
      templatePath = c;
      break;
    }
  }
  if (!templatePath) throw new Error('github-action.yml template not found');

  await ensureDir(path.dirname(outPath));
  const content = await readTextFile(templatePath);
  await writeTextFile(outPath, content);

  logger.success(`Wrote ${outPath}`);
  logger.blank();
  logger.info('Add these repository secrets:');
  logger.dim('  CWS_EXTENSION_ID, CWS_PUBLISHER_ID, CWS_CLIENT_ID, CWS_CLIENT_SECRET, CWS_REFRESH_TOKEN');
  logger.info('Optional variable: CWS_SOURCE_DIR (default ./dist)');
  logger.dim('Push a tag like v1.0.0 to trigger publish.');
  void copyFile;
}
