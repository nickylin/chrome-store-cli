import path from 'node:path';
import { spawn } from 'node:child_process';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { packExtension } from '../core/packager.js';
import { runPreflight } from '../core/preflight.js';
import {
  humanizePublishResult,
  humanizeUploadResult,
  printHumanResult,
} from '../core/results.js';
import {
  fetchStoreToken,
  publishExtension,
  uploadExtension,
} from '../core/uploader.js';
import { bumpExtensionVersion } from '../core/versioning.js';
import type { PublishType } from '../types.js';
import { diagnoseStoreError, toErrorMessage } from '../utils/errors.js';
import { pathExists, readJsonFile } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

export function registerReleaseCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('release')
      .description(
        'Full release pipeline: preflight → build → version bump → pack → upload → publish',
      )
      .option(
        '--bump <part>',
        'Version bump: patch | minor | major | none',
        'patch',
      )
      .option('--skip-preflight', 'Skip preflight gate', false)
      .option('--skip-build', 'Skip project build script', false)
      .option('--skip-upload', 'Stop after pack', false)
      .option('--skip-publish', 'Stop after upload', false)
      .option('--dry-run', 'Plan steps without upload/publish (still may pack)', false)
      .option(
        '-t, --target <type>',
        'Chrome publish type (default: TRUSTED_TESTERS in dev, else DEFAULT_PUBLISH)',
      )
      .option(
        '--deploy-percentage <n>',
        'Initial rollout percentage',
        (v) => Number(v),
      )
      .option('--message <text>', 'Changelog message for version bump'),
  ).action(
    async (options: {
      bump?: string;
      skipPreflight?: boolean;
      skipBuild?: boolean;
      skipUpload?: boolean;
      skipPublish?: boolean;
      dryRun?: boolean;
      target?: string;
      deployPercentage?: number;
      message?: string;
      env?: string;
      extension?: string;
    }) => {
      try {
        await runRelease(options);
      } catch (err) {
        logger.error(toErrorMessage(err));
        diagnoseStoreError(err, 'release');
        process.exitCode = 1;
      }
    },
  );
}

async function runRelease(options: {
  bump?: string;
  skipPreflight?: boolean;
  skipBuild?: boolean;
  skipUpload?: boolean;
  skipPublish?: boolean;
  dryRun?: boolean;
  target?: string;
  deployPercentage?: number;
  message?: string;
  env?: string;
  extension?: string;
}): Promise<void> {
  const { config, env } = await resolveConfig(options);
  const bump = options.bump ?? 'patch';
  if (!['patch', 'minor', 'major', 'none'].includes(bump)) {
    throw new Error('--bump must be patch|minor|major|none');
  }

  const publishType = resolvePublishType(options.target, env ?? config.env);

  logger.title('cws release');
  logger.dim(
    `env=${env ?? config.env ?? 'default'} · bump=${bump} · publish=${publishType}${options.dryRun ? ' · dry-run' : ''}`,
  );

  // 1) Preflight
  if (!options.skipPreflight) {
    const spinner = ora('Preflight...').start();
    const report = await runPreflight(config, { checkPrivacyUrl: false });
    if (!report.ok) {
      spinner.fail('Preflight failed');
      for (const section of report.sections.filter((s) => !s.ok)) {
        logger.error(`${section.name}: ${section.details.join('; ')}`);
      }
      throw new Error('Release aborted by preflight. Fix issues or pass --skip-preflight.');
    }
    spinner.succeed('Preflight passed');
  } else {
    logger.warn('Skipped preflight');
  }

  // 2) Build
  if (!options.skipBuild) {
    const script = config.buildScript ?? (await detectBuildScript());
    if (script) {
      const spinner = ora(`Building (${script})...`).start();
      await runShell(script);
      spinner.succeed('Build complete');
    } else {
      logger.warn('No build script found (config.buildScript or package.json#scripts.build) — skipped');
    }
  }

  // 3) Version bump
  if (bump !== 'none') {
    const result = await bumpExtensionVersion(
      config,
      bump as 'patch' | 'minor' | 'major',
      {
        changelogEntry: options.message,
        dryRun: options.dryRun,
      },
    );
    if (options.dryRun) {
      logger.info(`Would bump ${result.from} → ${result.to}`);
    } else {
      logger.success(`Version ${result.from} → ${result.to}`);
    }
  }

  // Re-load config path for pack after possible rebuild
  const { config: cfg } = await resolveConfig(options);

  // 4) Pack
  const zipPath = path.resolve(process.cwd(), cfg.zipName ?? 'extension.zip');
  const packSpinner = ora('Packing...').start();
  if (options.dryRun && bump === 'none') {
    await packExtension({
      sourceDir: cfg.sourceDir ?? './dist',
      outPath: zipPath,
      exclude: cfg.exclude,
      dryRun: true,
    });
    packSpinner.succeed('Pack dry-run complete');
  } else {
    const packed = await packExtension({
      sourceDir: cfg.sourceDir ?? './dist',
      outPath: zipPath,
      exclude: cfg.exclude,
      dryRun: false,
    });
    packSpinner.succeed(`Packed ${packed.manifest.name}@${packed.manifest.version}`);
  }

  if (options.skipUpload) {
    logger.success('Release stopped after pack (--skip-upload)');
    return;
  }

  if (options.dryRun) {
    logger.info(`Dry-run: would upload ${zipPath} and publish as ${publishType}`);
    logger.success('Release dry-run complete');
    return;
  }

  // 5) Upload
  const token = await fetchStoreToken(cfg);
  const upSpinner = ora('Uploading...').start();
  const uploadRes = await uploadExtension(cfg, zipPath, token);
  upSpinner.succeed('Upload complete');
  printHumanResult(humanizeUploadResult(uploadRes), { raw: uploadRes, showRaw: false });

  if (options.skipPublish) {
    logger.success('Release stopped after upload (--skip-publish)');
    return;
  }

  // 6) Publish
  const pubSpinner = ora(`Publishing (${publishType})...`).start();
  const publishRes = await publishExtension(
    cfg,
    publishType,
    token,
    options.deployPercentage,
  );
  pubSpinner.succeed('Publish submitted');
  printHumanResult(humanizePublishResult(publishRes, publishType), {
    raw: publishRes,
    showRaw: false,
  });

  logger.blank();
  logger.success('Release pipeline finished');
  logger.dim('Next: `cws status`');
}

function resolvePublishType(
  explicit: string | undefined,
  env: string | undefined,
): PublishType {
  if (explicit) {
    const map: Record<string, PublishType> = {
      DEFAULT_PUBLISH: 'DEFAULT_PUBLISH',
      TRUSTED_TESTERS: 'TRUSTED_TESTERS',
      STAGED_PUBLISH: 'STAGED_PUBLISH',
      default: 'DEFAULT_PUBLISH',
      trustedTesters: 'TRUSTED_TESTERS',
    };
    const value = map[explicit] ?? map[explicit.toUpperCase()];
    if (!value) throw new Error(`Invalid --target ${explicit}`);
    return value;
  }
  if ((env ?? '').toLowerCase() === 'dev') return 'TRUSTED_TESTERS';
  return 'DEFAULT_PUBLISH';
}

async function detectBuildScript(): Promise<string | undefined> {
  const pkgPath = path.resolve(process.cwd(), 'package.json');
  if (!(await pathExists(pkgPath))) return undefined;
  try {
    const pkg = await readJsonFile<{ scripts?: Record<string, string> }>(pkgPath);
    if (pkg.scripts?.build) return 'npm run build';
  } catch {
    return undefined;
  }
  return undefined;
}

function runShell(command: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, {
      cwd: process.cwd(),
      shell: true,
      stdio: 'inherit',
      env: process.env,
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Build command failed (${code}): ${command}`));
    });
  });
}
