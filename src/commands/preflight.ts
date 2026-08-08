import chalk from 'chalk';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { runPreflight } from '../core/preflight.js';
import { logger } from '../utils/logger.js';

export function registerPreflightCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('preflight')
      .description(
        'One-shot publish gate: readiness + assets + permissions + checklist + pack dry-run',
      )
      .option('--skip-checklist', 'Skip checklist section', false)
      .option('--skip-pack', 'Skip pack dry-run', false)
      .option('--skip-assets', 'Skip icon/screenshot checks', false)
      .option('--skip-permissions', 'Skip permission risk summary', false)
      .option('--skip-scan', 'Skip static mock-review scan', false)
      .option('--check-privacy-url', 'HEAD/GET check privacyPolicyUrl if set', false)
      .option('--json', 'Output JSON report', false),
  ).action(
    async (options: {
      skipChecklist?: boolean;
      skipPack?: boolean;
      skipAssets?: boolean;
      skipPermissions?: boolean;
      skipScan?: boolean;
      checkPrivacyUrl?: boolean;
      json?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config, env, extension } = await resolveConfig(options);
        const spinner = options.json
          ? null
          : ora('Running preflight...').start();

        const report = await runPreflight(config, {
          skipChecklist: options.skipChecklist,
          skipPack: options.skipPack,
          skipAssets: options.skipAssets,
          skipPermissions: options.skipPermissions,
          skipScan: options.skipScan,
          checkPrivacyUrl: options.checkPrivacyUrl,
        });

        if (options.json) {
          console.log(JSON.stringify({ env, extension, ...report }, null, 2));
          if (!report.ok) process.exitCode = 1;
          return;
        }

        spinner?.succeed(report.ok ? 'Preflight passed' : 'Preflight found blocking issues');
        logger.title('cws preflight');
        if (env || extension) {
          logger.dim(
            `context:${env ? ` env=${env}` : ''}${extension ? ` extension=${extension}` : ''}`,
          );
        }

        for (const section of report.sections) {
          const icon = section.ok ? chalk.green('✔') : chalk.red('✖');
          console.log(
            `\n${icon} ${chalk.bold(section.name)}  ${chalk.dim(`(errors=${section.errors}, warnings=${section.warnings})`)}`,
          );
          for (const line of section.details) {
            logger.dim(`    ${line}`);
          }
        }

        if (report.permissions?.some((p) => p.risk === 'high')) {
          logger.blank();
          logger.warn('High-risk permissions detected — ensure justifications are solid.');
          logger.dim('Tip: `cws permissions` and `cws prepare --permissions --force`');
        }

        logger.blank();
        if (report.ok) {
          logger.success('Ready for pack/upload (credentials still required for publish).');
          logger.dim('Next: `cws release` or `cws pack && cws upload && cws publish`');
        } else {
          logger.error('Preflight failed — fix errors before publishing.');
          logger.dim('Tips: `cws doctor`, `cws checklist`, `cws reject-help`');
          process.exitCode = 1;
        }
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}
