import type { Command } from 'commander';
import {
  loadConfig,
  setConfigValue,
  getConfigValue,
  listExtensions,
} from '../core/config.js';
import type { CwsConfig } from '../types.js';
import { logger } from '../utils/logger.js';
import { addGlobalOptions, resolveConfig } from '../cli/context.js';

const SETTABLE_KEYS = [
  'extensionId',
  'publisherId',
  'clientId',
  'clientSecret',
  'refreshToken',
  'sourceDir',
  'zipName',
  'privacyPolicyPath',
  'descriptionPath',
  'permissionsPath',
  'changelogPath',
  'templatesDir',
  'screenshotsDir',
  'privacyPolicyUrl',
  'buildScript',
  'env',
  'defaultExtension',
  'firefox.addonId',
  'firefox.apiKey',
  'firefox.apiSecret',
  'firefox.channel',
  'edge.productId',
  'edge.clientId',
  'edge.clientSecret',
  'edge.tenantId',
  'edge.accessTokenUrl',
];

export function registerConfigCommand(program: Command): void {
  const config = program
    .command('config')
    .description('Get or set configuration values');

  addGlobalOptions(
    config
      .command('get [key]')
      .description('Get a config value (or print all)')
      .option('--show-secrets', 'Show secret values instead of masking', false),
  ).action(
    async (
      key: string | undefined,
      options: { showSecrets?: boolean; env?: string; extension?: string },
    ) => {
      try {
        const { config: cfg, filepath, env, extension } = await resolveConfig(options);
        if (!key) {
          const printable = maskSecrets({ ...cfg }, !options.showSecrets);
          logger.info(filepath ? `Config: ${filepath}` : 'Config: (defaults + env)');
          if (env) logger.dim(`Active env: ${env}`);
          if (extension) logger.dim(`Active extension: ${extension}`);
          const exts = listExtensions(cfg);
          if (exts.length) logger.dim(`Extensions: ${exts.join(', ')}`);
          console.log(JSON.stringify(printable, null, 2));
          return;
        }
        let value = getConfigValue(cfg, key);
        if (
          !options.showSecrets &&
          typeof value === 'string' &&
          isSecretKey(key) &&
          value
        ) {
          value = mask(value);
        }
        if (typeof value === 'object') {
          console.log(JSON.stringify(value, null, 2));
        } else {
          console.log(value ?? '');
        }
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    },
  );

  config
    .command('set <key> <value>')
    .description('Set a config value in cws.config.json (supports dotted keys)')
    .action(async (key: string, value: string) => {
      try {
        if (!SETTABLE_KEYS.includes(key) && !key.includes('.')) {
          throw new Error(`Unknown key "${key}". Valid: ${SETTABLE_KEYS.join(', ')}`);
        }
        const filepath = await setConfigValue(key, value);
        logger.success(`Set ${key} in ${filepath}`);
        if (isSecretKey(key)) {
          logger.warn(
            'Prefer environment variables for secrets. Consider OS keychain / sops / age for local encryption.',
          );
        }
      } catch (err) {
        logger.error(err instanceof Error ? err.message : String(err));
        process.exitCode = 1;
      }
    });

  config
    .command('list-extensions')
    .description('List monorepo extension profiles')
    .action(async () => {
      const { config: cfg } = await loadConfig();
      const exts = listExtensions(cfg);
      if (!exts.length) {
        logger.info('No extensions map configured. Use `cws init --monorepo`.');
        return;
      }
      for (const name of exts) {
        const profile = cfg.extensions?.[name];
        console.log(
          `${name}${cfg.defaultExtension === name ? ' (default)' : ''} → ${profile?.sourceDir ?? ''}`,
        );
      }
    });
}

function isSecretKey(key: string): boolean {
  return /secret|token|apiKey|apiSecret|clientId/i.test(key);
}

function mask(value: string): string {
  if (value.length <= 8) return '****';
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

function maskSecrets(cfg: CwsConfig, enabled: boolean): CwsConfig {
  if (!enabled) return cfg;
  const next = structuredClone(cfg);
  for (const key of ['clientId', 'clientSecret', 'refreshToken'] as const) {
    if (next[key]) next[key] = mask(next[key]!);
  }
  if (next.firefox?.apiKey) next.firefox.apiKey = mask(next.firefox.apiKey);
  if (next.firefox?.apiSecret) next.firefox.apiSecret = mask(next.firefox.apiSecret);
  if (next.edge?.clientId) next.edge.clientId = mask(next.edge.clientId);
  if (next.edge?.clientSecret) next.edge.clientSecret = mask(next.edge.clientSecret);
  return next;
}
