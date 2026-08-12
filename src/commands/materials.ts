import chalk from 'chalk';
import ora from 'ora';
import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import {
  MATERIAL_REQUIREMENTS,
  checkMaterials,
  generateMaterials,
  syncListingLocales,
  translateMaterials,
} from '../core/materials.js';
import { LISTING_REQUIREMENTS } from '../core/listing.js';
import { loadConfigFileRaw, saveConfig } from '../core/config.js';
import { logger } from '../utils/logger.js';
import type { CwsConfig } from '../types.js';

export function registerMaterialsCommand(program: Command): void {
  const materials = program
    .command('materials')
    .description(
      'Store listing materials: check, generate, translate, sync multi-locale listing',
    );

  addGlobalOptions(
    materials
      .command('check')
      .description(
        'Validate icons, global/per-locale screenshots, promo, copy, and listing locales',
      )
      .option('--json', 'JSON output', false)
      .option('--requirements', 'Print store material requirements only', false),
  ).action(
    async (options: {
      json?: boolean;
      requirements?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        if (options.requirements) {
          logger.title('Chrome Web Store material requirements');
          for (const line of MATERIAL_REQUIREMENTS) console.log(`  • ${line}`);
          return;
        }
        const { config } = await resolveConfig(options);
        const spinner = options.json ? null : ora('Checking materials…').start();
        const report = await checkMaterials(config);
        spinner?.succeed(report.ok ? 'Materials OK' : 'Materials need work');

        if (options.json) {
          console.log(JSON.stringify(report, null, 2));
        } else {
          logger.title('cws materials check');
          for (const item of report.items) {
            const icon =
              item.status === 'pass'
                ? chalk.green('✔')
                : item.status === 'warn'
                  ? chalk.yellow('⚠')
                  : chalk.red('✖');
            console.log(`  ${icon} [${item.id}] ${item.message}`);
            if (item.requirement) logger.dim(`      need: ${item.requirement}`);
            if (item.path) logger.dim(`      path: ${item.path}`);
          }
          logger.blank();
          if (report.ok) {
            logger.success(
              'Listing materials look ready (still review localized copy/screenshots manually).',
            );
          } else {
            logger.error('Missing/invalid materials. Try:');
            logger.dim('  cws materials generate --listing --locales en,zh_CN');
            logger.dim('  cws materials translate --locales zh_CN');
            logger.dim('  cws materials sync --scaffold --write');
            process.exitCode = 1;
          }
        }
        if (!report.ok) process.exitCode = 1;
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );

  addGlobalOptions(
    materials
      .command('generate')
      .description(
        'Generate icons, global screenshots, promo tile, shared copy, and/or per-locale listing',
      )
      .option('--icons', 'Generate icon set (16/32/48/128)')
      .option('--screenshots', 'Generate global screenshot placeholders')
      .option('--promo', 'Generate 440×280 promo tile (global only)')
      .option('--copy', 'Generate shared privacy/permissions templates')
      .option(
        '--listing',
        'Scaffold official per-locale listing (description + screenshots + meta)',
      )
      .option('--from <png>', 'Source PNG to resize into icon sizes')
      .option(
        '--locales <list>',
        'Locales for listing scaffold (e.g. en,zh_CN). Default: config.locales',
      )
      .option('--no-update-manifest', 'Do not write icons into manifest.json')
      .option('--ai', 'Enhance copy via configured AI provider', false)
      .option('-f, --force', 'Overwrite existing files', false),
  ).action(
    async (options: {
      icons?: boolean;
      screenshots?: boolean;
      promo?: boolean;
      copy?: boolean;
      listing?: boolean;
      from?: string;
      locales?: string;
      updateManifest?: boolean;
      ai?: boolean;
      force?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config } = await resolveConfig(options);
        const locales = options.locales
          ? options.locales.split(',').map((s) => s.trim()).filter(Boolean)
          : undefined;
        const spinner = ora('Generating materials…').start();
        const result = await generateMaterials(config, {
          icons: options.icons,
          screenshots: options.screenshots,
          promo: options.promo,
          copy: options.copy,
          listing: options.listing,
          from: options.from,
          locales,
          force: options.force,
          ai: options.ai,
          updateManifest: options.updateManifest,
        });
        spinner.succeed('Materials generate complete');
        for (const f of result.created) logger.success(`created ${f}`);
        for (const f of result.updated) logger.info(`updated ${f}`);
        for (const f of result.skipped) logger.warn(`skipped ${f}`);
        if (options.icons) {
          logger.blank();
          logger.info(
            'Icons: export RGBA PNG with transparent backgrounds. Verify with `cws materials check`.',
          );
        }
        logger.blank();
        logger.info('Next: replace placeholders, add locales to config.listing, then:');
        logger.dim('  cws materials check');
        logger.dim('  cws materials sync --write   # align with _locales');
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );

  addGlobalOptions(
    materials
      .command('translate')
      .description(
        'Create per-locale listing under store/listing/<locale>/ (stub or AI)',
      )
      .requiredOption(
        '--locales <list>',
        'Target locales, comma-separated (e.g. zh_CN,ja)',
      )
      .option('--ai', 'Use AI translation when configured', false)
      .option('--no-screenshots', 'Skip localized screenshot placeholders')
      .option('-f, --force', 'Overwrite existing locale files', false),
  ).action(
    async (options: {
      locales: string;
      ai?: boolean;
      screenshots?: boolean;
      force?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config } = await resolveConfig(options);
        const locales = options.locales
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (!locales.length) throw new Error('Provide at least one locale');
        const spinner = ora(`Translating listing → ${locales.join(', ')}…`).start();
        const result = await translateMaterials(config, {
          locales,
          force: options.force,
          ai: options.ai,
          screenshots: options.screenshots,
        });
        spinner.succeed('Translate complete');
        for (const f of result.created) logger.success(`created ${f}`);
        for (const f of result.skipped) logger.warn(`skipped ${f}`);
        logger.blank();
        logger.info(
          'Add these locales to cws.config.json → locales + listing, or run:',
        );
        logger.dim('  cws materials sync --write');
        logger.dim('Paste each store/listing/<locale>/ into Dashboard → Store listing → that language');
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );

  addGlobalOptions(
    materials
      .command('locales')
      .description(
        'Show extension _locales vs configured listing locales (official CWS model)',
      )
      .option('--json', 'JSON output', false),
  ).action(
    async (options: { json?: boolean; env?: string; extension?: string }) => {
      try {
        const { config } = await resolveConfig(options);
        const report = await syncListingLocales(config, { scaffold: false });
        if (options.json) {
          console.log(JSON.stringify(report, null, 2));
          return;
        }
        logger.title('cws materials locales');
        logger.info('Official model: `_locales` enables dashboard languages; listing materials are per-locale.');
        for (const line of LISTING_REQUIREMENTS) logger.dim(`  • ${line}`);
        logger.blank();
        console.log(
          `  extension _locales: ${
            report.extensionLocales.length
              ? report.extensionLocales.map((l) => l.locale).join(', ')
              : '(none — pack _locales into the zip)'
          }`,
        );
        console.log(`  config locales:     ${report.configuredLocales.join(', ') || '(none)'}`);
        if (report.missingInConfig.length) {
          logger.warn(`missing in config.listing: ${report.missingInConfig.join(', ')}`);
        }
        if (report.missingInExtension.length) {
          logger.warn(
            `in config but not in _locales: ${report.missingInExtension.join(', ')}`,
          );
        }
        if (!report.missingInConfig.length && !report.missingInExtension.length) {
          logger.success('Locales look aligned (or no _locales to compare yet).');
        } else {
          logger.blank();
          logger.info('Fix with:');
          logger.dim('  cws materials sync --scaffold --write');
        }
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );

  addGlobalOptions(
    materials
      .command('sync')
      .description(
        'Align config.listing + store/listing/* with extension _locales/*',
      )
      .option('--scaffold', 'Create missing store/listing/<locale>/ trees', false)
      .option('--write', 'Write defaultLocale/locales/listing into cws.config.json', false)
      .option('-f, --force', 'Overwrite existing listing files when scaffolding', false),
  ).action(
    async (options: {
      scaffold?: boolean;
      write?: boolean;
      force?: boolean;
      env?: string;
      extension?: string;
    }) => {
      try {
        const { config, filepath } = await resolveConfig(options);
        const spinner = ora('Syncing listing locales…').start();
        const report = await syncListingLocales(config, {
          scaffold: options.scaffold,
          force: options.force,
        });
        spinner.succeed('Sync analysis complete');

        for (const f of report.scaffolded) logger.success(`created ${f}`);
        for (const f of report.skipped) logger.warn(`skipped ${f}`);

        if (options.write) {
          const raw =
            (await loadConfigFileRaw(filepath)) ??
            ({ ...(config as CwsConfig) } as CwsConfig);
          const next: CwsConfig = {
            ...raw,
            defaultLocale: report.suggestedConfig.defaultLocale,
            locales: report.suggestedConfig.locales,
            listing: report.suggestedConfig.listing,
          };
          const out = await saveConfig(next);
          logger.success(`updated ${out}`);
        } else {
          logger.blank();
          logger.info('Suggested config overlay (use --write to persist):');
          console.log(JSON.stringify(report.suggestedConfig, null, 2));
        }

        if (report.extensionLocales.length === 0) {
          logger.warn(
            'No `_locales` found under sourceDir — add them so CWS shows language dropdowns.',
          );
        }
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}
