import chalk from 'chalk';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { scanExtension } from '../core/scan.js';
import { logger } from '../utils/logger.js';

export function registerScanCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('scan')
      .description('Static mock-review scan (remote code heuristics, risky permissions, size)')
      .option('--json', 'JSON output', false),
  ).action(async (options: { json?: boolean; env?: string; extension?: string }) => {
    try {
      const { config } = await resolveConfig(options);
      const spinner = options.json ? null : ora('Scanning package…').start();
      const findings = await scanExtension(config);
      spinner?.succeed('Scan complete');

      if (options.json) {
        console.log(JSON.stringify({ findings }, null, 2));
      } else {
        logger.title('cws scan');
        for (const f of findings) {
          const icon =
            f.level === 'error'
              ? chalk.red('✖')
              : f.level === 'warn'
                ? chalk.yellow('⚠')
                : chalk.green('✔');
          console.log(`  ${icon} [${f.code}] ${f.message}${f.file ? chalk.dim(` (${f.file})`) : ''}`);
        }
      }

      if (findings.some((f) => f.level === 'error')) {
        process.exitCode = 1;
        logger.blank();
        logger.error('Scan found blocking issues. Fix before upload.');
        logger.dim('Tip: `cws reject-help remote`');
      }
    } catch (err) {
      logger.error(err instanceof Error ? err.message : String(err));
      process.exitCode = 1;
    }
  });
}
