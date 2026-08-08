import type { Command } from 'commander';
import { loadConfig, type LoadConfigOptions } from '../core/config.js';
import type { CwsConfig } from '../types.js';

export interface GlobalCliOptions {
  env?: string;
  extension?: string;
}

export function addGlobalOptions(command: Command): Command {
  return command
    .option('--env <name>', 'Config environment overlay (dev/prod/...)')
    .option('--extension <name>', 'Extension profile name (monorepo)');
}

export async function resolveConfig(
  opts: GlobalCliOptions,
  cwd = process.cwd(),
): Promise<{ config: CwsConfig; filepath?: string; env?: string; extension?: string }> {
  const loadOpts: LoadConfigOptions = {
    cwd,
    env: opts.env,
    extension: opts.extension,
  };
  return loadConfig(loadOpts);
}
