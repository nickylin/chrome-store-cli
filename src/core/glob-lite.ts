import path from 'node:path';
import { readdir } from 'node:fs/promises';

export interface GlobOptions {
  cwd: string;
  ignore?: string[];
  onlyFiles?: boolean;
  dot?: boolean;
}

/**
 * Minimal glob for packing: walks `** /*` under cwd and filters with simple ignore globs.
 * Supports `**`, `*`, and path-prefix patterns used by default exclude list.
 */
export default async function fg(
  pattern: string,
  options: GlobOptions,
): Promise<string[]> {
  if (pattern !== '**/*') {
    throw new Error('glob-lite currently only supports pattern "**/*"');
  }

  const ignore = options.ignore ?? [];
  const results: string[] = [];

  async function walk(relDir: string): Promise<void> {
    const absDir = path.join(options.cwd, relDir);
    let entries;
    try {
      entries = await readdir(absDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (!options.dot && entry.name.startsWith('.')) {
        // Still allow matching via ignore-aware walk for nested dirs that aren't dotfiles at root
        if (entry.name !== '.' && entry.name !== '..') {
          // skip hidden unless explicitly needed
        }
      }

      if (!options.dot && entry.name.startsWith('.')) {
        continue;
      }

      const relPath = relDir ? path.join(relDir, entry.name) : entry.name;
      const posixPath = relPath.split(path.sep).join('/');

      if (entry.isDirectory()) {
        if (isIgnored(posixPath + '/', ignore) || isIgnored(posixPath, ignore)) {
          continue;
        }
        await walk(relPath);
      } else if (entry.isFile()) {
        if (!isIgnored(posixPath, ignore)) {
          results.push(posixPath);
        }
      }
    }
  }

  await walk('');
  return results.sort();
}

function isIgnored(filePath: string, patterns: string[]): boolean {
  return patterns.some((pattern) => matchGlob(filePath, pattern));
}

function matchGlob(filePath: string, pattern: string): boolean {
  // Normalize
  const p = pattern.replace(/^\.\//, '');
  const f = filePath.replace(/^\.\//, '');

  // Exact directory prefix: **/node_modules/**
  if (p.includes('**/')) {
    const regex = globToRegExp(p);
    return regex.test(f) || regex.test(f.replace(/\/$/, ''));
  }

  return globToRegExp(p).test(f);
}

function globToRegExp(glob: string): RegExp {
  let source = '^';
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (char === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') {
        source += '(?:.*/)?';
        i += 2;
      } else {
        source += '.*';
        i += 1;
      }
    } else if (char === '*') {
      source += '[^/]*';
    } else if (char === '?') {
      source += '[^/]';
    } else if ('.$^+{}[]()\\|'.includes(char)) {
      source += `\\${char}`;
    } else {
      source += char;
    }
  }
  source += '$';
  return new RegExp(source);
}
