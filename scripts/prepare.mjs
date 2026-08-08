#!/usr/bin/env node
/**
 * Build only when developing from git / GitHub install.
 * Published npm tarballs already include dist/ and do not ship src/.
 */
import { access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

async function main() {
  try {
    await access(new URL('../src/bin/cws.ts', import.meta.url));
  } catch {
    return;
  }
  const result = spawnSync('npm', ['run', 'build'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.status) process.exit(result.status ?? 1);
}

main();
