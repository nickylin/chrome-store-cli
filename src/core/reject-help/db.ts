import type { RejectHelpEntry } from '../../types.js';

export const REJECT_HELP_DB: RejectHelpEntry[] = [
  {
    id: 'single-purpose',
    title: 'Single purpose / unrelated features',
    symptoms: [
      'Rejected for not having a single purpose',
      'Listing describes multiple unrelated tools',
    ],
    causes: [
      'Extension bundles unrelated features',
      'Description markets a suite instead of one clear job',
    ],
    fixes: [
      'Narrow the product to one user job',
      'Rewrite listing to match the single purpose',
      'Split unrelated features into separate extensions',
    ],
    docsUrl:
      'https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines',
    tags: ['policy', 'listing', 'purpose'],
  },
  {
    id: 'permission-justification',
    title: 'Insufficient permission justification',
    symptoms: [
      'Permission justification incomplete',
      'Requested permissions not needed for stated purpose',
    ],
    causes: [
      'Broad host permissions without explanation',
      'Permissions requested for future use',
    ],
    fixes: [
      'Run `cws prepare --permissions` and customize justifications',
      'Remove unused permissions',
      'Prefer activeTab over broad hosts when possible',
    ],
    tags: ['permissions', 'privacy'],
  },
  {
    id: 'privacy-policy',
    title: 'Missing or inadequate privacy policy',
    symptoms: [
      'Privacy policy URL missing',
      'Privacy policy does not match data practices',
    ],
    causes: [
      'No publicly accessible privacy policy',
      'Policy omits remote data collection / third parties',
    ],
    fixes: [
      'Generate a draft with `cws prepare --privacy`',
      'Host the policy on HTTPS',
      'Ensure Privacy practices form matches the policy',
    ],
    tags: ['privacy', 'listing'],
  },
  {
    id: 'remote-code',
    title: 'Remote hosted code',
    symptoms: [
      'Violates remote code restrictions',
      'Executes script fetched from a server',
    ],
    causes: [
      'eval / new Function on remote strings',
      'Loading external JS at runtime',
    ],
    fixes: [
      'Ship all logic inside the package',
      'Use configuration JSON instead of remote JS',
      'Audit dependencies for dynamic script loading',
    ],
    tags: ['mv3', 'security'],
  },
  {
    id: 'metadata-mismatch',
    title: 'Listing metadata does not match functionality',
    symptoms: [
      'Screenshots show unrelated product',
      'Description promises features not in the build',
    ],
    causes: ['Outdated store assets', 'Marketing copy ahead of implementation'],
    fixes: [
      'Update screenshots and description to match the uploaded build',
      'Align manifest description with store listing',
    ],
    tags: ['listing', 'assets'],
  },
  {
    id: 'impersonation',
    title: 'Trademark / impersonation',
    symptoms: ['Rejected for impersonating another product or brand'],
    causes: ['Name/icon too similar to a well-known product'],
    fixes: [
      'Choose a distinctive name and icon',
      'Avoid official brand logos unless authorized',
    ],
    tags: ['branding', 'policy'],
  },
  {
    id: 'deceptive',
    title: 'Deceptive installation / social engineering',
    symptoms: ['Misleading claims', 'Forced navigation / dark patterns'],
    causes: ['Aggressive upsells', 'Fake system warnings'],
    fixes: [
      'Remove deceptive UI',
      'Make value proposition honest and optional',
    ],
    tags: ['policy', 'ux'],
  },
  {
    id: 'manifest-icons',
    title: 'Missing store icon / asset requirements',
    symptoms: ['Missing 128px icon', 'Screenshot size invalid'],
    causes: ['icons["128"] absent', 'Wrong screenshot dimensions'],
    fixes: [
      'Provide 128px icon in manifest.icons',
      'Use 1280x800 or 640x400 screenshots',
      'Run `cws checklist` before upload',
    ],
    tags: ['assets', 'packaging'],
  },
  {
    id: 'transparent-icons',
    title: 'Opaque / non-transparent extension icons',
    symptoms: [
      'Toolbar icon shows a white or colored square background',
      'Store listing icon looks like a flat app tile',
    ],
    causes: [
      'Icons exported as JPEG or RGB PNG without alpha',
      'Design exported with a solid background fill on the full canvas',
    ],
    fixes: [
      'Re-export manifest icons (16/32/48/128) as RGBA PNG with transparent corners',
      'Use `cws materials generate --icons --from ./brand.png --force` from a transparent master',
      'Run `cws materials check` — look for icons-transparency warnings',
    ],
    docsUrl: 'https://developer.chrome.com/docs/webstore/images#icons',
    tags: ['assets', 'icons', 'branding'],
  },
  {
    id: 'trademark-listing-assets',
    title: 'Trademark / unauthorized branding in listing',
    symptoms: [
      'Rejected for trademark or brand misuse',
      'Screenshots or icon resemble an official product logo',
    ],
    causes: [
      'Third-party logos used in icons or screenshots without permission',
      'Listing implies official affiliation with a brand',
    ],
    fixes: [
      'Use your own distinctive icon; avoid official logos unless authorized',
      'Factual naming like “for YouTube” is usually OK; do not claim to be official',
      'Update screenshots to show your UI, not third-party marketing assets',
    ],
    docsUrl:
      'https://developer.chrome.com/docs/webstore/program-policies/trademark',
    tags: ['branding', 'listing', 'policy'],
  },
  {
    id: 'account-verification',
    title: 'Developer account / verification issues',
    symptoms: ['Cannot publish', 'Identity verification required'],
    causes: ['Unverified payout/identity info', 'New account restrictions'],
    fixes: [
      'Complete developer verification in the dashboard',
      'Ensure the publishing account owns the item',
    ],
    tags: ['account'],
  },
  {
    id: 'repeat-violation',
    title: 'Repeat policy violation',
    symptoms: ['Item taken down after prior warning'],
    causes: ['Shipping previously rejected behavior again'],
    fixes: [
      'Diff against the last rejected build',
      'Document remediations in the review notes',
      'Use `cws reject-help <keyword>` while fixing',
    ],
    tags: ['policy'],
  },
];

export function searchRejectHelp(query?: string): RejectHelpEntry[] {
  if (!query) return REJECT_HELP_DB;
  const q = query.toLowerCase();
  return REJECT_HELP_DB.filter((entry) => {
    const blob = [
      entry.id,
      entry.title,
      ...entry.symptoms,
      ...entry.causes,
      ...entry.fixes,
      ...entry.tags,
    ]
      .join(' ')
      .toLowerCase();
    return blob.includes(q);
  });
}
