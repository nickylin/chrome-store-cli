import path from 'node:path';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { extractWhatsNew } from '../src/core/whatsnew.js';

describe('extractWhatsNew', () => {
  it('reads latest changelog section', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'cws-wn-'));
    const file = path.join(dir, 'CHANGELOG.md');
    await writeFile(
      file,
      '# Changelog\n\n## [1.2.0] — 2026-08-08\n\n- Cool feature\n- Fix bug\n\n## [1.1.0]\n\n- Older\n',
    );
    const prev = process.cwd();
    process.chdir(dir);
    try {
      const result = await extractWhatsNew({ changelogPath: './CHANGELOG.md' });
      expect(result.version).toBe('1.2.0');
      expect(result.text).toContain('Cool feature');
    } finally {
      process.chdir(prev);
    }
  });
});
