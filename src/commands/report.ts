import path from 'node:path';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { runChecklist } from '../core/checklist/runner.js';
import { writeChecklistReport } from '../core/report.js';
import { logger } from '../utils/logger.js';

export function registerReportCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('report')
      .description('Generate an HTML / Markdown / JSON checklist report')
      .option('-f, --format <type>', 'html | md | json', 'html')
      .option('-o, --out <path>', 'Output path')
      .option('--title <text>', 'Report title'),
  ).action(
    async (options: {
      format?: string;
      out?: string;
      title?: string;
      env?: string;
      extension?: string;
    }) => {
      try {
        await runReport(options);
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}

async function runReport(options: {
  format?: string;
  out?: string;
  title?: string;
  env?: string;
  extension?: string;
}): Promise<void> {
  const format = (options.format ?? 'html') as 'html' | 'md' | 'json';
  if (!['html', 'md', 'json'].includes(format)) {
    throw new Error('format must be html, md, or json');
  }
  const outPath =
    options.out ??
    path.resolve(
      process.cwd(),
      'store',
      `checklist-report.${format === 'md' ? 'md' : format}`,
    );

  const { config } = await resolveConfig(options);
  const spinner = ora('Generating report...').start();
  const results = await runChecklist(config);
  const written = await writeChecklistReport(results, config, {
    format,
    outPath,
    title: options.title,
  });
  spinner.succeed(`Report written → ${written}`);
}
