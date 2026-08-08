import path from 'node:path';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { writeChecklistReport } from '../src/core/report.js';
import { CHECKLIST_ITEMS } from '../src/core/checklist/items.js';

describe('writeChecklistReport', () => {
  it('writes html report', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'cws-report-'));
    const out = path.join(dir, 'report.html');
    await writeChecklistReport(
      [
        { item: CHECKLIST_ITEMS[0]!, status: 'pass', message: 'ok' },
        { item: CHECKLIST_ITEMS[1]!, status: 'fail', message: 'missing' },
      ],
      { extensionId: 'abc', env: 'dev' },
      { format: 'html', outPath: out },
    );
    const html = await readFile(out, 'utf8');
    expect(html).toContain('checklist report');
    expect(html).toContain('pass');
  });
});
