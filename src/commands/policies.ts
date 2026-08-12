import type { Command } from 'commander';
import {
  formatPoliciesList,
  POLICIES_HUB_URL,
  PROGRAM_POLICIES,
} from '../core/policies.js';
import { logger } from '../utils/logger.js';

export function registerPoliciesCommand(program: Command): void {
  const policies = program
    .command('policies')
    .description('Chrome Web Store Program Policies — official hub and CLI check map');

  policies
    .command('list')
    .description('Print policy areas mapped to cws checks with official doc URLs')
    .option('--json', 'Output as JSON', false)
    .option('--hub', 'Print only the official policies hub URL', false)
    .action((options: { json?: boolean; hub?: boolean }) => {
      if (options.hub) {
        console.log(POLICIES_HUB_URL);
        return;
      }
      if (options.json) {
        console.log(
          JSON.stringify(
            { hub: POLICIES_HUB_URL, policies: PROGRAM_POLICIES },
            null,
            2,
          ),
        );
        return;
      }
      console.log(formatPoliciesList());
      logger.blank();
      logger.dim('Tip: `cws reject-help <keyword>` links each topic to these policies.');
    });

  policies
    .option('--hub', 'Print only the official policies hub URL', false)
    .action((options: { hub?: boolean }) => {
      if (options.hub) {
        console.log(POLICIES_HUB_URL);
        return;
      }
      policies.outputHelp();
    });
}
