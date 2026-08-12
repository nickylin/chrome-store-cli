import chalk from 'chalk';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { runChecklist, summarizeChecklist } from '../core/checklist/runner.js';
import { POLICIES_HUB_URL } from '../core/policies.js';
import { logger } from '../utils/logger.js';

const STATUS_ICON = {
  pass: chalk.green('✔'),
  fail: chalk.red('✖'),
  warn: chalk.yellow('⚠'),
  manual: chalk.blue('○'),
} as const;

export function registerChecklistCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('checklist')
      .description('Run the Chrome Web Store listing checklist')
      .option('--json', 'Output results as JSON', false),
  ).action(
    async (options: { json?: boolean; env?: string; extension?: string }) => {
      try {
        await runChecklistCommand(options);
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}

async function runChecklistCommand(options: {
  json?: boolean;
  env?: string;
  extension?: string;
}): Promise<void> {
  const { config } = await resolveConfig(options);
  const spinner = options.json ? null : ora('Running checklist...').start();

  const results = await runChecklist(config);
  const summary = summarizeChecklist(results);
  spinner?.succeed('Checklist complete');

  if (options.json) {
    console.log(JSON.stringify({ summary, results }, null, 2));
    if (summary.requiredFailed > 0) process.exitCode = 1;
    return;
  }

  let currentCategory = '';
  for (const result of results) {
    if (result.item.category !== currentCategory) {
      currentCategory = result.item.category;
      logger.title(currentCategory);
    }
    const icon = STATUS_ICON[result.status];
    const req = result.item.required ? '' : chalk.dim(' (optional)');
    console.log(`  ${icon} ${result.item.title}${req}`);
    if (result.message) {
      logger.dim(`      ${result.message}`);
    }
  }

  logger.blank();
  const autoTotal = summary.total - summary.manual;
  const progress =
    autoTotal === 0 ? 0 : Math.round((summary.pass / autoTotal) * 100);

  logger.info(
    `Progress: ${summary.pass} passed · ${summary.fail} failed · ${summary.warn} warnings · ${summary.manual} manual`,
  );
  logger.info(`Auto-check pass rate: ${progress}% (${summary.pass}/${autoTotal} auto items)`);

  if (summary.requiredFailed > 0) {
    logger.error(
      `${summary.requiredFailed} required item(s) failed. Fix them before upload/publish.`,
    );
    logger.dim('Tip: `cws reject-help` and `cws report --format html`');
    process.exitCode = 1;
  } else if (summary.manual > 0) {
    logger.warn(
      `${summary.manual} item(s) need manual verification — review them carefully.`,
    );
  } else {
    logger.success('All automated checks passed.');
  }

  logger.blank();
  logger.dim(`Official Chrome Web Store Program Policies: ${POLICIES_HUB_URL}`);
  logger.dim('Tip: `cws policies list` maps each policy area to CLI checks.');
}
