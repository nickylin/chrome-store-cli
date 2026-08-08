import path from 'node:path';
import { readFile } from 'node:fs/promises';
import type { CwsConfig, ManifestV3 } from '../types.js';
import fg from './glob-lite.js';
import { loadManifest } from '../utils/manifest.js';
import { pathExists } from '../utils/fs.js';

export interface ScanFinding {
  level: 'error' | 'warn' | 'info';
  code: string;
  message: string;
  file?: string;
}

const REMOTE_CODE_PATTERNS: Array<{ re: RegExp; code: string; message: string }> = [
  {
    re: /\beval\s*\(/,
    code: 'remote-eval',
    message: 'Use of eval() is blocked under MV3 remote code policy',
  },
  {
    re: /\bnew\s+Function\s*\(/,
    code: 'remote-new-function',
    message: 'new Function(...) is treated like remote/dynamic code',
  },
  {
    re: /\.setTimeout\s*\(\s*['"`]/,
    code: 'remote-settimeout-string',
    message: 'setTimeout(string) is dynamic code execution',
  },
  {
    re: /\.setInterval\s*\(\s*['"`]/,
    code: 'remote-setinterval-string',
    message: 'setInterval(string) is dynamic code execution',
  },
  {
    re: /chrome\.runtime\.getPackageDirectoryEntry/,
    code: 'legacy-api',
    message: 'Legacy API may indicate outdated packaging patterns',
  },
  {
    re: /https?:\/\/[^"'`\s]+\/[^"'`\s]*\.js\b/,
    code: 'remote-js-url',
    message: 'Possible remote JS URL — ensure it is not executed as code',
  },
];

export async function scanExtension(
  config: CwsConfig,
  cwd = process.cwd(),
): Promise<ScanFinding[]> {
  const findings: ScanFinding[] = [];
  const sourceDir = path.resolve(cwd, config.sourceDir ?? './dist');

  if (!(await pathExists(sourceDir))) {
    return [
      {
        level: 'error',
        code: 'source-missing',
        message: `sourceDir not found: ${sourceDir}`,
      },
    ];
  }

  let manifest: ManifestV3;
  try {
    manifest = await loadManifest(sourceDir);
  } catch (err) {
    return [
      {
        level: 'error',
        code: 'manifest',
        message: err instanceof Error ? err.message : String(err),
      },
    ];
  }

  if (manifest.manifest_version !== 3) {
    findings.push({
      level: 'error',
      code: 'mv2',
      message: 'Manifest V2 is not accepted for new store submissions',
    });
  }

  const perms = [
    ...(manifest.permissions ?? []),
    ...(manifest.host_permissions ?? []),
  ];
  if (perms.includes('<all_urls>') || perms.includes('*://*/*')) {
    findings.push({
      level: 'warn',
      code: 'broad-host',
      message: 'Broad host permissions increase rejection risk — justify tightly',
    });
  }
  if (perms.includes('webRequest') || perms.includes('webRequestBlocking')) {
    findings.push({
      level: 'warn',
      code: 'webrequest',
      message: 'webRequest is high-scrutiny; prefer declarativeNetRequest when possible',
    });
  }

  const desc = `${manifest.name ?? ''} ${manifest.description ?? ''}`.toLowerCase();
  if (/(best|fastest|official|#1|guaranteed)/i.test(desc)) {
    findings.push({
      level: 'warn',
      code: 'marketing-claims',
      message: 'Strong marketing claims in name/description can trigger policy review',
    });
  }

  const files = await fg('**/*', {
    cwd: sourceDir,
    ignore: ['**/*.map', '**/node_modules/**'],
    onlyFiles: true,
  });

  let totalBytes = 0;
  for (const rel of files) {
    const abs = path.join(sourceDir, rel);
    const buf = await readFile(abs);
    totalBytes += buf.length;

    if (!/\.(js|mjs|cjs|html|css)$/i.test(rel)) continue;
    // skip very large bundles for pattern scan chunk
    const text = buf.length > 1_500_000 ? buf.subarray(0, 1_500_000).toString('utf8') : buf.toString('utf8');
    for (const rule of REMOTE_CODE_PATTERNS) {
      if (rule.re.test(text)) {
        findings.push({
          level: rule.code.startsWith('remote-') ? 'error' : 'warn',
          code: rule.code,
          message: rule.message,
          file: rel,
        });
      }
    }
  }

  if (totalBytes > 20 * 1024 * 1024) {
    findings.push({
      level: 'warn',
      code: 'package-large',
      message: `Unpacked size ~${(totalBytes / (1024 * 1024)).toFixed(1)}MB — large packages get more scrutiny`,
    });
  }

  if (files.some((f) => f === '.env' || f.endsWith('/.env'))) {
    findings.push({
      level: 'error',
      code: 'env-in-package',
      message: '.env should not be packaged — check exclude rules',
      file: '.env',
    });
  }

  if (findings.length === 0) {
    findings.push({
      level: 'info',
      code: 'scan-clean',
      message: 'No static policy heuristics matched',
    });
  }

  return findings;
}
