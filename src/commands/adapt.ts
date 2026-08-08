import type { Command } from 'commander';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';
import { adaptManifestForStore } from '../core/adapt.js';
import { logger } from '../utils/logger.js';

export function registerAdaptCommand(program: Command): void {
  addGlobalOptions(
    program
      .command('adapt')
      .description('Adapt built extension manifest/package for Firefox or Edge')
      .argument('<store>', 'firefox | edge')
      .option('-o, --out <dir>', 'Output directory')
      .option('--gecko-id <id>', 'Firefox gecko id override'),
  ).action(
    async (
      storeArg: string,
      options: { out?: string; geckoId?: string; env?: string; extension?: string },
    ) => {
      try {
        const store = storeArg.toLowerCase();
        if (store !== 'firefox' && store !== 'edge') {
          throw new Error('store must be firefox or edge');
        }
        const { config } = await resolveConfig(options);
        const result = await adaptManifestForStore(config, store, {
          outDir: options.out,
          geckoId: options.geckoId,
        });
        logger.success(`Adapted package for ${result.store} → ${result.outDir}`);
        for (const change of result.changes) logger.dim(`  • ${change}`);
        logger.blank();
        logger.info(
          `Next: \`cws pack --source ${result.outDir}\` then \`cws ${store} upload --dry-run\``,
        );
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );
}
