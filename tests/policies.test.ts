import { describe, expect, it } from 'vitest';
import {
  formatPoliciesList,
  formatPolicyReferencesBlock,
  getPolicyForRejectHelp,
  POLICIES_HUB_URL,
  PROGRAM_POLICIES,
} from '../src/core/policies.js';

describe('policies module', () => {
  it('defines the official policies hub URL', () => {
    expect(POLICIES_HUB_URL).toBe(
      'https://developer.chrome.com/docs/webstore/program-policies/policies',
    );
  });

  it('includes hub URL in formatted list output', () => {
    const text = formatPoliciesList();
    expect(text).toContain(POLICIES_HUB_URL);
    expect(text).toContain('Policy area');
    expect(text).toContain('CLI check');
    expect(text).toContain('Official doc');
  });

  it('maps reject-help slugs to official policy pages', () => {
    expect(getPolicyForRejectHelp('single-purpose')?.url).toContain(
      'quality-guidelines',
    );
    expect(getPolicyForRejectHelp('remote-code')?.url).toContain('remote-code');
    expect(getPolicyForRejectHelp('privacy-policy')?.url).toContain(
      'user-data-faq',
    );
  });

  it('includes policy references block with hub and entries', () => {
    const block = formatPolicyReferencesBlock();
    expect(block).toContain(POLICIES_HUB_URL);
    for (const policy of PROGRAM_POLICIES) {
      expect(block).toContain(policy.url);
    }
  });
});
