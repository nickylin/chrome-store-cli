import path from 'node:path';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { buildDashboardFill } from '../core/dashboard-fill.js';
import { loadManifest } from '../utils/manifest.js';
import { writeTextFile } from '../utils/fs.js';
import { logger } from '../utils/logger.js';

export function registerDashboardFillCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('dashboard-fill')
      .description(
        'Print ready-to-paste Chrome Web Store dashboard fields (single purpose, permissions, privacy, reviewer notes)',
      )
      .option(
        '-o, --out <path>',
        'Write to file (default: stdout only)',
      )
      .option(
        '--locale <code>',
        'Listing locale for copy (default: config defaultLocale or en)',
      )
      .option(
        '--all-locales',
        'Include all configured listing locales',
        false,
      ),
  ).action(
    async (options: {
      out?: string;
      locale?: string;
      allLocales?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config } = await resolveConfig(options);
        const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
        const manifest = await loadManifest(sourceDir);
        const result = await buildDashboardFill(config, manifest, {
          locale: options.locale,
          allLocales: options.allLocales,
        });

        if (options.out) {
          const out = path.resolve(process.cwd(), options.out);
          await writeTextFile(out, result.text);
          logger.success(`Wrote ${out}`);
        } else {
          console.log(result.text);
        }

        for (const w of result.warnings) {
          logger.warn(w);
        }

        logger.dim(
          'Tip: paste sections into Developer Dashboard → Privacy, Store listing, and Review notes.',
        );
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}
