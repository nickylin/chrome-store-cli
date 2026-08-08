import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import type { Command } from 'commander';
import { createSolidPng } from '../utils/png.js';
import { logger } from '../utils/logger.js';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function registerTutorialCommand(program: Command): void {
  program
    .command('tutorial')
    .description('5-minute interactive walkthrough with a demo extension (no upload)')
    .option('-d, --dir <path>', 'Demo directory', './.cws/tutorial-demo')
    .option('--skip-run', 'Only scaffold demo files', false)
    .action(async (options: { dir?: string; skipRun?: boolean }) => {
      try {
        await runTutorial(options);
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });
}

async function runTutorial(options: { dir?: string; skipRun?: boolean }): Promise<void> {
  const dir = path.resolve(process.cwd(), options.dir ?? './.cws/tutorial-demo');
  const ext = path.join(dir, 'extension');
  const shots = path.join(dir, 'store', 'screenshots');
  await mkdir(path.join(ext, 'icons'), { recursive: true });
  await mkdir(shots, { recursive: true });

  await writeFile(
    path.join(ext, 'manifest.json'),
    JSON.stringify(
      {
        manifest_version: 3,
        name: 'CWS Tutorial Demo',
        version: '0.1.0',
        description: 'Demo extension for chrome-store-cli tutorial',
        icons: { '128': 'icons/icon128.png' },
        action: { default_popup: 'popup.html' },
        permissions: ['storage'],
      },
      null,
      2,
    ),
  );
  await writeFile(path.join(ext, 'icons/icon128.png'), createSolidPng(128, 128));
  await writeFile(path.join(shots, 'shot.png'), createSolidPng(1280, 800));
  await writeFile(
    path.join(ext, 'popup.html'),
    '<!doctype html><html><body><h1>Tutorial Demo</h1></body></html>\n',
  );
  await writeFile(
    path.join(dir, 'cws.config.json'),
    JSON.stringify(
      {
        sourceDir: './extension',
        zipName: 'tutorial.zip',
        screenshotsDir: './store/screenshots',
        privacyPolicyPath: './store/privacy.md',
        descriptionPath: './store/description.md',
        permissionsPath: './store/permissions.md',
        changelogPath: './CHANGELOG.md',
      },
      null,
      2,
    ),
  );
  await writeFile(
    path.join(dir, 'CHANGELOG.md'),
    '# Changelog\n\n## [0.1.0] — 2026-08-08\n\n- Initial tutorial demo\n',
  );

  logger.success(`Scaffolded tutorial demo at ${dir}`);
  if (options.skipRun) return;

  const cli = path.resolve(__dirname, 'cws.js');
  const steps: Array<[string, string[]]> = [
    ['prepare templates', ['prepare', '--force']],
    ['permissions analysis', ['permissions']],
    ['static scan', ['scan']],
    ['preflight gate', ['preflight', '--skip-checklist']],
    ['pack zip', ['pack', '--out', './tutorial.zip']],
    ['whats new text', ['whatsnew', '--stdout']],
    ['html report', ['report', '--format', 'html', '--out', './store/report.html']],
  ];

  logger.blank();
  logger.title('Running tutorial steps (no upload)');
  for (const [label, args] of steps) {
    logger.info(`→ ${label}: cws ${args.join(' ')}`);
    const code = await runCli(cli, args, dir);
    if (code !== 0) {
      throw new Error(`Tutorial step failed: ${label}`);
    }
  }

  logger.blank();
  logger.success('Tutorial complete.');
  logger.info('Next for a real extension:');
  logger.dim('  1. cws auth chrome');
  logger.dim('  2. cws preflight');
  logger.dim('  3. cws release --env dev');
  logger.dim(`Demo files kept in ${dir}`);
}

function runCli(cli: string, args: string[], cwd: string): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cli, ...args], {
      cwd,
      stdio: 'inherit',
      env: process.env,
    });
    child.on('close', (code) => resolve(code ?? 1));
    child.on('error', () => resolve(1));
  });
}
