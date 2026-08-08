import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Command } from 'commander';
import type { PluginModule } from '../types.js';
import { loadConfig } from './config.js';
import { logger } from '../utils/logger.js';
import { pathExists } from '../utils/fs.js';

export async function loadPlugins(program: Command, cwd = process.cwd()): Promise<void> {
  const { config } = await loadConfig({ cwd });
  const plugins = config.plugins ?? [];

  // Auto-discover ./cws-plugins/*.{js,mjs,cjs,ts} is out of scope for runtime;
  // users list modules explicitly. Also load package-local folder index if present.
  const autoIndex = path.join(cwd, 'cws-plugins', 'index.js');
  const autoIndexMjs = path.join(cwd, 'cws-plugins', 'index.mjs');
  const discovered: string[] = [...plugins];
  if (await pathExists(autoIndex)) discovered.push(autoIndex);
  else if (await pathExists(autoIndexMjs)) discovered.push(autoIndexMjs);

  const unique = [...new Set(discovered)];
  for (const spec of unique) {
    try {
      const resolved = resolvePluginSpec(spec, cwd);
      const mod = (await import(resolved)) as {
        default?: PluginModule;
      } & PluginModule;
      const plugin = mod.default ?? mod;
      if (!plugin || typeof plugin.register !== 'function') {
        logger.warn(`Plugin ${spec} does not export register()`);
        continue;
      }
      await plugin.register({
        program,
        logger,
        loadConfig,
      });
      logger.dim(`Loaded plugin: ${plugin.name ?? spec}`);
    } catch (err) {
      logger.warn(
        `Failed to load plugin ${spec}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}

function resolvePluginSpec(spec: string, cwd: string): string {
  if (spec.startsWith('.') || path.isAbsolute(spec)) {
    return pathToFileURL(path.resolve(cwd, spec)).href;
  }
  // package name — let Node resolve
  return spec;
}
