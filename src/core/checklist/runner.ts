import path from 'node:path';
import type { ChecklistItem, ChecklistResult, CwsConfig } from '../../types.js';
import { pathExists } from '../../utils/fs.js';
import { loadManifest } from '../../utils/manifest.js';
import { CHECKLIST_ITEMS } from './items.js';

function resolveConfigPath(
  config: CwsConfig,
  key: string | undefined,
): string | undefined {
  if (!key) return undefined;
  const value = config[key as keyof CwsConfig];
  if (typeof value === 'string') {
    return path.resolve(process.cwd(), value);
  }
  return undefined;
}

async function evaluateItem(
  item: ChecklistItem,
  config: CwsConfig,
): Promise<ChecklistResult> {
  try {
    switch (item.check) {
      case 'config': {
        if (!item.configKey) {
          return { item, status: 'manual', message: 'Manual verification required' };
        }
        // Special-case oauth: require all three
        if (item.id === 'oauth-creds') {
          const ok =
            Boolean(config.clientId) &&
            Boolean(config.clientSecret) &&
            Boolean(config.refreshToken);
          return {
            item,
            status: ok ? 'pass' : 'fail',
            message: ok
              ? 'OAuth credentials present'
              : 'Missing clientId / clientSecret / refreshToken',
          };
        }
        const value = config[item.configKey];
        const ok = Boolean(value && String(value).trim());
        return {
          item,
          status: ok ? 'pass' : item.required ? 'fail' : 'warn',
          message: ok ? `${item.configKey} is set` : `${item.configKey} is missing`,
        };
      }
      case 'file': {
        const filePath = resolveConfigPath(config, item.path);
        if (!filePath) {
          return {
            item,
            status: item.required ? 'fail' : 'warn',
            message: 'Path not configured',
          };
        }
        const exists = await pathExists(filePath);
        // For sourceDir, also require manifest.json
        if (item.id === 'source-dir' && exists) {
          const hasManifest = await pathExists(
            path.join(filePath, 'manifest.json'),
          );
          return {
            item,
            status: hasManifest ? 'pass' : 'fail',
            message: hasManifest
              ? `Found ${filePath}`
              : `No manifest.json in ${filePath}`,
          };
        }
        return {
          item,
          status: exists ? 'pass' : item.required ? 'fail' : 'warn',
          message: exists ? `Found ${filePath}` : `Missing ${filePath}`,
        };
      }
      case 'manifest': {
        const sourceDir = path.resolve(
          process.cwd(),
          config.sourceDir ?? './dist',
        );
        if (!(await pathExists(path.join(sourceDir, 'manifest.json')))) {
          return {
            item,
            status: 'fail',
            message: `Cannot read manifest in ${sourceDir}`,
          };
        }
        const manifest = await loadManifest(sourceDir);
        if (item.manifestKey === 'manifest_version') {
          const ok = manifest.manifest_version === 3;
          return {
            item,
            status: ok ? 'pass' : 'fail',
            message: ok
              ? 'Manifest V3'
              : `manifest_version=${manifest.manifest_version}`,
          };
        }
        if (item.manifestKey === 'icons') {
          const has128 = Boolean(manifest.icons?.['128']);
          return {
            item,
            status: has128 ? 'pass' : item.required ? 'fail' : 'warn',
            message: has128 ? '128px icon present' : 'Missing icons["128"]',
          };
        }
        if (item.manifestKey === 'description') {
          const desc = manifest.description ?? '';
          if (!desc) {
            return { item, status: 'fail', message: 'description is empty' };
          }
          if (desc.length > 132) {
            return {
              item,
              status: 'warn',
              message: `description is ${desc.length} chars (store limit 132)`,
            };
          }
          return { item, status: 'pass', message: 'description ok' };
        }
        if (item.manifestKey === 'name') {
          const name = manifest.name ?? '';
          if (!name) {
            return { item, status: 'fail', message: 'name is empty' };
          }
          if (name.length > 75) {
            return {
              item,
              status: 'warn',
              message: `name is ${name.length} chars (limit 75)`,
            };
          }
          return { item, status: 'pass', message: `name: ${name}` };
        }
        const value = item.manifestKey
          ? manifest[item.manifestKey]
          : undefined;
        const ok = value !== undefined && value !== null && value !== '';
        return {
          item,
          status: ok ? 'pass' : item.required ? 'fail' : 'warn',
          message: ok
            ? `${item.manifestKey} present`
            : `${item.manifestKey} missing`,
        };
      }
      case 'screenshots': {
        const { validateScreenshots } = await import('../assets.js');
        const issues = await validateScreenshots(config);
        const errors = issues.filter((i) => i.level === 'error');
        const warns = issues.filter((i) => i.level === 'warn');
        const oks = issues.filter((i) => i.level === 'info' && i.code === 'screenshot-ok');
        if (errors.length) {
          return {
            item,
            status: 'fail',
            message: errors[0]!.message,
          };
        }
        if (oks.length) {
          return {
            item,
            status: 'pass',
            message: `${oks.length} valid screenshot(s)`,
          };
        }
        return {
          item,
          status: item.required ? 'fail' : 'warn',
          message: warns[0]?.message ?? 'No valid screenshots',
        };
      }
      case 'manual':
      default:
        return {
          item,
          status: 'manual',
          message: 'Manual verification required',
        };
    }
  } catch (err) {
    return {
      item,
      status: 'fail',
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function runChecklist(
  config: CwsConfig,
  items: ChecklistItem[] = CHECKLIST_ITEMS,
): Promise<ChecklistResult[]> {
  const results: ChecklistResult[] = [];
  for (const item of items) {
    results.push(await evaluateItem(item, config));
  }
  return results;
}

export function summarizeChecklist(results: ChecklistResult[]): {
  pass: number;
  fail: number;
  warn: number;
  manual: number;
  total: number;
  requiredFailed: number;
} {
  const summary = {
    pass: 0,
    fail: 0,
    warn: 0,
    manual: 0,
    total: results.length,
    requiredFailed: 0,
  };
  for (const r of results) {
    summary[r.status] += 1;
    if (r.status === 'fail' && r.item.required) {
      summary.requiredFailed += 1;
    }
  }
  return summary;
}
