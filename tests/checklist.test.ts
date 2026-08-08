import { describe, expect, it } from 'vitest';
import { summarizeChecklist } from '../src/core/checklist/runner.js';
import type { ChecklistResult } from '../src/types.js';
import { CHECKLIST_ITEMS } from '../src/core/checklist/items.js';

describe('summarizeChecklist', () => {
  it('counts statuses', () => {
    const results: ChecklistResult[] = [
      {
        item: CHECKLIST_ITEMS[0],
        status: 'pass',
      },
      {
        item: CHECKLIST_ITEMS[1],
        status: 'fail',
      },
      {
        item: { ...CHECKLIST_ITEMS[2], required: true },
        status: 'fail',
      },
      {
        item: CHECKLIST_ITEMS[3],
        status: 'manual',
      },
    ];
    const summary = summarizeChecklist(results);
    expect(summary.pass).toBe(1);
    expect(summary.fail).toBe(2);
    expect(summary.manual).toBe(1);
    expect(summary.requiredFailed).toBeGreaterThanOrEqual(1);
  });
});
