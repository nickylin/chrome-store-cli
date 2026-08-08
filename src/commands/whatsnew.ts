import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { extractWhatsNew, writeWhatsNewFile } from '../core/whatsnew.js';
import { logger } from '../utils/logger.js';

export function registerWhatsNewCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('whatsnew')
      .description('Generate store "What\'s new" text from CHANGELOG')
      .option('-o, --out <path>', 'Write to file (default ./store/whats-new.txt)')
      .option('--max-length <n>', 'Truncate length', (v) => Number(v), 1000)
      .option('--version <ver>', 'Pick a specific changelog version')
      .option('--stdout', 'Print only (do not write file)', false),
  ).action(
    async (options: {
      out?: string;
      maxLength?: number;
      version?: string;
      stdout?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config } = await resolveConfig(options);
        if (options.stdout) {
          const result = await extractWhatsNew(config, {
            maxLength: options.maxLength,
            version: options.version,
          });
          console.log(result.text);
          if (result.truncated) logger.warn('Truncated to max length');
          return;
        }
        const { file, result } = await writeWhatsNewFile(config, options.out);
        logger.success(`Wrote ${file}`);
        logger.dim(`Version: ${result.version ?? '?'}${result.truncated ? ' (truncated)' : ''}`);
        logger.blank();
        console.log(result.text);
        logger.blank();
        logger.info('Paste into Chrome Web Store "What\'s new in this version".');
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}
