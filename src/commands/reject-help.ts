import chalk from 'chalk';
import type { Command } from 'commander';
import {
  POLICIES_HUB_URL,
  resolveRejectHelpPolicyUrl,
} from '../core/policies.js';
import { searchRejectHelp } from '../core/reject-help/db.js';
import { logger } from '../utils/logger.js';

export function registerRejectHelpCommand(program: Command): void {
  program
    .command('reject-help [query]')
    .description('Search common Chrome Web Store rejection reasons and fixes')
    .option('--json', 'Output as JSON', false)
    .option('--list', 'List all entries', false)
    .action(async (query: string | undefined, options: { json?: boolean; list?: boolean }) => {
      const results = options.list ? searchRejectHelp() : searchRejectHelp(query);
      if (options.json) {
        console.log(JSON.stringify(results, null, 2));
        return;
      }
      if (results.length === 0) {
        logger.warn(`No reject-help entries matched "${query}". Try --list`);
        process.exitCode = 1;
        return;
      }
      logger.title(`reject-help${query ? `: ${query}` : ''}`);
      for (const entry of results) {
        console.log(chalk.bold(`\n${entry.title}`), chalk.dim(`(${entry.id})`));
        console.log(chalk.cyan('Symptoms'));
        for (const s of entry.symptoms) console.log(`  • ${s}`);
        console.log(chalk.cyan('Likely causes'));
        for (const s of entry.causes) console.log(`  • ${s}`);
        console.log(chalk.cyan('Fixes'));
        for (const s of entry.fixes) console.log(`  • ${s}`);
        const policyUrl =
          entry.docsUrl ?? resolveRejectHelpPolicyUrl(entry.id);
        if (policyUrl) logger.dim(`Official policy: ${policyUrl}`);
        logger.dim(`Tags: ${entry.tags.join(', ')}`);
      }
      logger.blank();
      logger.info(`${results.length} entr${results.length === 1 ? 'y' : 'ies'} shown.`);
      logger.dim(`Policy hub: ${POLICIES_HUB_URL}`);
    });
}
