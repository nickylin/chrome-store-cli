import path from 'node:path';
import chalk from 'chalk';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import {
  listExtensions,
  requireCredentials,
  requireEdgeCredentials,
  requireFirefoxCredentials,
} from '../core/config.js';
import type { DoctorIssue } from '../types.js';
import { pathExists } from '../utils/fs.js';
import { loadManifest, validateManifest } from '../utils/manifest.js';
import { logger } from '../utils/logger.js';

export function registerDoctorCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('doctor')
      .description('Diagnose environment, config, and project readiness'),
  ).action(async (options: { env?: string; extension?: string }) => {
    try {
      await runDoctor(options);
    } catch (err) {
      logger.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 1;
    }
  });
}

async function runDoctor(options: {
  env?: string;
  extension?: string;
}): Promise<void> {
  const issues: DoctorIssue[] = [];

  const nodeMajor = Number(process.versions.node.split('.')[0]);
  if (nodeMajor < 18) {
    issues.push({
      level: 'error',
      code: 'node-version',
      message: `Node.js ${process.versions.node} detected; chrome-store-cli requires Node 18+`,
      hint: 'Upgrade Node.js: https://nodejs.org/',
    });
  } else {
    issues.push({
      level: 'info',
      code: 'node-version',
      message: `Node.js ${process.versions.node}`,
    });
  }

  const { config, filepath, env, extension } = await resolveConfig(options);

  if (!filepath) {
    issues.push({
      level: 'warn',
      code: 'no-config',
      message: 'No cws.config.* found',
      hint: 'Run `cws init` to create one',
    });
  } else {
    issues.push({
      level: 'info',
      code: 'config-file',
      message: `Config loaded from ${filepath}`,
    });
  }

  if (env) {
    issues.push({ level: 'info', code: 'env', message: `Active environment: ${env}` });
  }
  if (extension) {
    issues.push({
      level: 'info',
      code: 'extension-profile',
      message: `Active extension profile: ${extension}`,
    });
  }
  const exts = listExtensions(config);
  if (exts.length) {
    issues.push({
      level: 'info',
      code: 'extensions',
      message: `Monorepo extensions: ${exts.join(', ')}`,
    });
  }

  // Chrome credentials
  try {
    requireCredentials(config);
    issues.push({
      level: 'info',
      code: 'chrome-credentials',
      message: 'Chrome Web Store credentials present',
    });
  } catch (err) {
    issues.push({
      level: 'error',
      code: 'chrome-credentials',
      message: err instanceof Error ? err.message.split('\n')[0]! : String(err),
      hint: 'See docs/credentials.md',
    });
  }

  // Firefox / Edge optional
  try {
    requireFirefoxCredentials(config);
    issues.push({
      level: 'info',
      code: 'firefox-credentials',
      message: 'Firefox AMO credentials present',
    });
  } catch (err) {
    issues.push({
      level: 'warn',
      code: 'firefox-credentials',
      message: err instanceof Error ? err.message : String(err),
      hint: 'Only required for `cws firefox *` / multi publish including firefox',
    });
  }

  try {
    requireEdgeCredentials(config);
    issues.push({
      level: 'info',
      code: 'edge-credentials',
      message: 'Edge Add-ons credentials present',
    });
  } catch (err) {
    issues.push({
      level: 'warn',
      code: 'edge-credentials',
      message: err instanceof Error ? err.message : String(err),
      hint: 'Only required for `cws edge *` / multi publish including edge',
    });
  }

  const secretsInFile =
    filepath?.endsWith('.json') &&
    Boolean(
      config.clientSecret ||
        config.refreshToken ||
        config.firefox?.apiSecret ||
        config.edge?.clientSecret,
    );
  if (secretsInFile && !process.env.CWS_REFRESH_TOKEN) {
    issues.push({
      level: 'warn',
      code: 'secrets-in-file',
      message: 'Secrets appear to be stored in the config file',
      hint: 'Prefer env vars; consider OS keychain / sops / age for local encryption',
    });
  }

  const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
  if (!(await pathExists(sourceDir))) {
    issues.push({
      level: 'warn',
      code: 'source-dir',
      message: `sourceDir does not exist: ${sourceDir}`,
      hint: 'Build your extension first, or update sourceDir in config',
    });
  } else if (!(await pathExists(path.join(sourceDir, 'manifest.json')))) {
    issues.push({
      level: 'error',
      code: 'manifest-missing',
      message: `manifest.json not found in ${sourceDir}`,
    });
  } else {
    try {
      const manifest = await loadManifest(sourceDir);
      const manifestIssues = validateManifest(manifest);
      issues.push({
        level: 'info',
        code: 'manifest',
        message: `Found ${manifest.name}@${manifest.version}`,
      });
      for (const mi of manifestIssues) {
        issues.push({
          level: mi.level === 'error' ? 'error' : 'warn',
          code: 'manifest-validate',
          message: mi.message,
        });
      }
    } catch (err) {
      issues.push({
        level: 'error',
        code: 'manifest-read',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  for (const [label, key] of [
    ['Privacy policy', 'privacyPolicyPath'],
    ['Description', 'descriptionPath'],
    ['Permissions', 'permissionsPath'],
  ] as const) {
    const rel = config[key];
    if (!rel) continue;
    const abs = path.resolve(process.cwd(), rel);
    if (await pathExists(abs)) {
      issues.push({
        level: 'info',
        code: `file-${key}`,
        message: `${label}: ${abs}`,
      });
    } else {
      issues.push({
        level: 'warn',
        code: `file-${key}`,
        message: `${label} not found: ${abs}`,
        hint: 'Run `cws prepare` to generate templates',
      });
    }
  }

  if (config.plugins?.length) {
    issues.push({
      level: 'info',
      code: 'plugins',
      message: `Configured plugins: ${config.plugins.join(', ')}`,
    });
  }

  // Secrets tracked in git?
  try {
    const { checkSecretsInGit } = await import('../core/secrets-check.js');
    const secretRisks = await checkSecretsInGit();
    for (const risk of secretRisks) {
      issues.push({
        level: risk.level,
        code: risk.code,
        message: risk.message,
        hint: risk.path,
      });
    }
    if (secretRisks.length === 0) {
      issues.push({
        level: 'info',
        code: 'secrets-git',
        message: 'No obvious secrets tracked by git',
      });
    }
  } catch (err) {
    issues.push({
      level: 'warn',
      code: 'secrets-git',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  // Store assets (icons + screenshots)
  try {
    const { validateStoreAssets } = await import('../core/assets.js');
    const assetIssues = await validateStoreAssets(config, {
      checkPrivacyUrl: Boolean(config.privacyPolicyUrl),
    });
    for (const a of assetIssues) {
      if (a.level === 'info') {
        issues.push({ level: 'info', code: a.code, message: a.message, hint: a.path });
      } else {
        issues.push({
          level: a.level,
          code: a.code,
          message: a.message,
          hint: a.path,
        });
      }
    }
  } catch (err) {
    issues.push({
      level: 'warn',
      code: 'assets',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  logger.title('cws doctor');
  let errors = 0;
  let warns = 0;

  for (const issue of issues) {
    const icon =
      issue.level === 'error'
        ? chalk.red('✖')
        : issue.level === 'warn'
          ? chalk.yellow('⚠')
          : chalk.green('✔');
    console.log(`  ${icon} [${issue.code}] ${issue.message}`);
    if (issue.hint) logger.dim(`      → ${issue.hint}`);
    if (issue.level === 'error') errors += 1;
    if (issue.level === 'warn') warns += 1;
  }

  logger.blank();
  if (errors > 0) {
    logger.error(`Doctor found ${errors} error(s) and ${warns} warning(s).`);
    process.exitCode = 1;
  } else if (warns > 0) {
    logger.warn(`Doctor found ${warns} warning(s). You're close!`);
  } else {
    logger.success('All checks look good.');
  }
}
