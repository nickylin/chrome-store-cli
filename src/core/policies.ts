/**
 * Official Chrome Web Store Program Policies hub and CLI check mapping.
 * Policy text lives on developer.chrome.com — link only; do not duplicate here.
 */

export const POLICIES_HUB_URL =
  'https://developer.chrome.com/docs/webstore/program-policies/policies';

export interface ProgramPolicy {
  id: string;
  title: string;
  url: string;
  /** cws subcommands / checks that help verify this policy area */
  cliChecks: string[];
  /** Matches `RejectHelpEntry.id` in reject-help/db.ts when applicable */
  rejectHelpSlug?: string;
}

export const PROGRAM_POLICIES: ProgramPolicy[] = [
  {
    id: 'single-purpose',
    title: 'Single purpose',
    url: 'https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines',
    cliChecks: ['checklist', 'dashboard-fill', 'review-notes'],
    rejectHelpSlug: 'single-purpose',
  },
  {
    id: 'permissions',
    title: 'Use of permissions',
    url: 'https://developer.chrome.com/docs/webstore/program-policies/permissions',
    cliChecks: ['checklist', 'permissions', 'dashboard-fill', 'prepare --permissions'],
    rejectHelpSlug: 'permission-justification',
  },
  {
    id: 'remote-code',
    title: 'Remote hosted code (MV3)',
    url: 'https://developer.chrome.com/docs/webstore/program-policies/remote-code',
    cliChecks: ['scan', 'checklist', 'preflight'],
    rejectHelpSlug: 'remote-code',
  },
  {
    id: 'user-data',
    title: 'User data & privacy',
    url: 'https://developer.chrome.com/docs/webstore/program-policies/user-data-faq',
    cliChecks: ['checklist', 'materials check', 'prepare --privacy', 'dashboard-fill'],
    rejectHelpSlug: 'privacy-policy',
  },
  {
    id: 'trademark',
    title: 'Trademark & branding',
    url: 'https://developer.chrome.com/docs/webstore/program-policies/trademark',
    cliChecks: ['checklist', 'materials check', 'reject-help'],
    rejectHelpSlug: 'trademark-listing-assets',
  },
  {
    id: 'impersonation',
    title: 'Impersonation & intellectual property',
    url: 'https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property',
    cliChecks: ['checklist', 'reject-help'],
    rejectHelpSlug: 'impersonation',
  },
  {
    id: 'deceptive-install',
    title: 'Deceptive installation tactics',
    url: 'https://developer.chrome.com/docs/webstore/program-policies/deceptive-installation-tactics',
    cliChecks: ['checklist', 'reject-help'],
    rejectHelpSlug: 'deceptive',
  },
  {
    id: 'listing-metadata',
    title: 'Listing requirements & metadata',
    url: 'https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines',
    cliChecks: ['checklist', 'materials check', 'dashboard-fill'],
    rejectHelpSlug: 'metadata-mismatch',
  },
];

const REJECT_HELP_POLICY_MAP = new Map(
  PROGRAM_POLICIES.filter((p) => p.rejectHelpSlug).map((p) => [
    p.rejectHelpSlug!,
    p,
  ]),
);

export function getPolicyForRejectHelp(rejectHelpId: string): ProgramPolicy | undefined {
  return REJECT_HELP_POLICY_MAP.get(rejectHelpId);
}

export function resolveRejectHelpPolicyUrl(rejectHelpId: string): string | undefined {
  return getPolicyForRejectHelp(rejectHelpId)?.url;
}

function padColumn(text: string, width: number): string {
  return text.length >= width ? text : text + ' '.repeat(width - text.length);
}

/** Plain-text table for `cws policies list` and dashboard paste blocks. */
export function formatPoliciesList(): string {
  const titleCol = Math.max(
    'Policy area'.length,
    ...PROGRAM_POLICIES.map((p) => p.title.length),
  );
  const cliCol = Math.max(
    'CLI check'.length,
    ...PROGRAM_POLICIES.map((p) => p.cliChecks.join(', ').length),
  );

  const lines: string[] = [
    'Chrome Web Store Program Policies (official hub):',
    POLICIES_HUB_URL,
    '',
    `${padColumn('Policy area', titleCol)} | ${padColumn('CLI check', cliCol)} | Official doc`,
    `${'-'.repeat(titleCol)}-|-${'-'.repeat(cliCol)}-|-------------`,
  ];

  for (const policy of PROGRAM_POLICIES) {
    const cli = policy.cliChecks.join(', ');
    lines.push(
      `${padColumn(policy.title, titleCol)} | ${padColumn(cli, cliCol)} | ${policy.url}`,
    );
  }

  return lines.join('\n');
}

/** Short block appended to dashboard-fill / review-notes output. */
export function formatPolicyReferencesBlock(): string {
  const lines: string[] = [
    'Official policy hub:',
    POLICIES_HUB_URL,
    '',
    'Related policy pages:',
  ];
  for (const policy of PROGRAM_POLICIES) {
    lines.push(`- ${policy.title}: ${policy.url}`);
  }
  return lines.join('\n');
}
