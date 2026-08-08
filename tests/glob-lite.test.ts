import path from 'node:path';
import { mkdtemp, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import fg from '../src/core/glob-lite.js';

describe('glob-lite', () => {
  it('lists files and respects ignore patterns', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'cws-glob-'));
    await mkdir(path.join(root, 'a'));
    await writeFile(path.join(root, 'manifest.json'), '{}');
    await writeFile(path.join(root, 'a', 'script.js'), 'console.log(1)');
    await writeFile(path.join(root, 'a', 'script.js.map'), 'map');
    await mkdir(path.join(root, 'node_modules', 'x'), { recursive: true });
    await writeFile(path.join(root, 'node_modules', 'x', 'index.js'), 'x');

    const files = await fg('**/*', {
      cwd: root,
      ignore: ['**/node_modules/**', '**/*.map'],
      onlyFiles: true,
    });

    expect(files).toContain('manifest.json');
    expect(files).toContain('a/script.js');
    expect(files).not.toContain('a/script.js.map');
    expect(files.some((f) => f.includes('node_modules'))).toBe(false);
  });
});
