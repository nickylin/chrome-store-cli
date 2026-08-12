import type { ChecklistItem } from '../../types.js';

/**
 * Phase-1 Chrome Web Store listing checklist.
 * Designed for community contribution in Phase 2+.
 */
export const CHECKLIST_ITEMS: ChecklistItem[] = [
  // Account & credentials
  {
    id: 'dev-account',
    category: 'Account',
    title: 'Chrome Web Store developer account',
    description:
      'You have a registered Chrome Web Store developer account ($5 one-time fee).',
    check: 'manual',
    required: true,
    docsUrl: 'https://chrome.google.com/webstore/devconsole',
  },
  {
    id: 'extension-id',
    category: 'Account',
    title: 'Extension ID configured',
    description: 'extensionId is set in config or CWS_EXTENSION_ID.',
    check: 'config',
    configKey: 'extensionId',
    required: true,
  },
  {
    id: 'publisher-id',
    category: 'Account',
    title: 'Publisher ID configured',
    description: 'publisherId is set (required for Chrome Web Store API v2).',
    check: 'config',
    configKey: 'publisherId',
    required: true,
  },
  {
    id: 'oauth-creds',
    category: 'Account',
    title: 'OAuth credentials configured',
    description: 'clientId, clientSecret, and refreshToken are available.',
    check: 'config',
    configKey: 'refreshToken',
    required: true,
  },

  // Manifest
  {
    id: 'manifest-v3',
    category: 'Manifest',
    title: 'Manifest V3',
    description: 'manifest_version is 3.',
    check: 'manifest',
    manifestKey: 'manifest_version',
    required: true,
  },
  {
    id: 'manifest-name',
    category: 'Manifest',
    title: 'Extension name',
    description: 'manifest.name is set and ≤ 75 characters.',
    check: 'manifest',
    manifestKey: 'name',
    required: true,
  },
  {
    id: 'manifest-version',
    category: 'Manifest',
    title: 'Version string',
    description: 'manifest.version follows Chrome version format.',
    check: 'manifest',
    manifestKey: 'version',
    required: true,
  },
  {
    id: 'manifest-description',
    category: 'Manifest',
    title: 'Short description',
    description: 'manifest.description is set (≤ 132 characters).',
    check: 'manifest',
    manifestKey: 'description',
    required: true,
  },
  {
    id: 'manifest-icons',
    category: 'Manifest',
    title: 'Store icon (128px)',
    description: 'manifest.icons includes a 128px icon.',
    check: 'manifest',
    manifestKey: 'icons',
    required: true,
  },
  {
    id: 'transparent-icons',
    category: 'Manifest',
    title: 'Transparent extension icons',
    description:
      '16/32/48/128 PNG icons use RGBA with transparent backgrounds (no solid app-tile fill). Run `cws materials check`.',
    check: 'manual',
    required: false,
    docsUrl:
      'https://developer.chrome.com/docs/webstore/images#icons',
  },

  // Store listing assets
  {
    id: 'privacy-policy',
    category: 'Store Listing',
    title: 'Privacy policy',
    description:
      'A privacy policy file exists (required if you handle user data).',
    check: 'file',
    path: 'privacyPolicyPath',
    required: true,
  },
  {
    id: 'store-description',
    category: 'Store Listing',
    title: 'Detailed store description',
    description: 'A longer store description is prepared.',
    check: 'file',
    path: 'descriptionPath',
    required: false,
  },
  {
    id: 'permissions-justification',
    category: 'Store Listing',
    title: 'Permission justifications',
    description: 'You documented why each permission is needed.',
    check: 'file',
    path: 'permissionsPath',
    required: true,
  },
  {
    id: 'screenshots',
    category: 'Store Listing',
    title: 'Screenshots (1280x800 or 640x400)',
    description:
      'At least one valid screenshot in screenshotsDir (default ./store/screenshots).',
    check: 'screenshots',
    required: true,
  },
  {
    id: 'promo-images',
    category: 'Store Listing',
    title: 'Promotional images',
    description: 'Small promo tile (440x280) recommended for discoverability.',
    check: 'manual',
    required: false,
  },

  // Privacy & compliance
  {
    id: 'single-purpose',
    category: 'Compliance',
    title: 'Single purpose',
    description:
      'Extension has a narrow, well-defined purpose that matches its description.',
    check: 'manual',
    required: true,
    docsUrl:
      'https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines',
  },
  {
    id: 'permission-minimal',
    category: 'Compliance',
    title: 'Minimal permissions',
    description: 'Only request permissions that are strictly necessary.',
    check: 'manual',
    required: true,
    docsUrl:
      'https://developer.chrome.com/docs/webstore/program-policies/permissions',
  },
  {
    id: 'remote-code',
    category: 'Compliance',
    title: 'No remote code',
    description:
      'MV3: do not execute remote hosted code; all logic ships in the package.',
    check: 'manual',
    required: true,
    docsUrl:
      'https://developer.chrome.com/docs/webstore/program-policies/remote-code',
  },
  {
    id: 'trademark-branding',
    category: 'Compliance',
    title: 'Trademark & listing assets',
    description:
      'Do not use third-party logos in icons/screenshots without permission. Factual “for YouTube” style naming is OK; avoid impersonation.',
    check: 'manual',
    required: true,
    docsUrl:
      'https://developer.chrome.com/docs/webstore/program-policies/trademark',
  },
  {
    id: 'misleading-functionality',
    category: 'Compliance',
    title: 'No misleading functionality',
    description:
      'Listing, screenshots, and behavior must match the uploaded build; no impersonation or deceptive install patterns.',
    check: 'manual',
    required: true,
    docsUrl:
      'https://developer.chrome.com/docs/webstore/program-policies/deceptive-installation-tactics',
  },
  {
    id: 'user-data',
    category: 'Compliance',
    title: 'User data disclosure',
    description:
      'Privacy practices form in the Developer Dashboard is completed accurately.',
    check: 'manual',
    required: true,
    docsUrl:
      'https://developer.chrome.com/docs/webstore/program-policies/user-data-faq',
  },

  // Packaging
  {
    id: 'source-dir',
    category: 'Packaging',
    title: 'Build output ready',
    description: 'sourceDir exists and contains manifest.json.',
    check: 'file',
    path: 'sourceDir',
    required: true,
  },
  {
    id: 'no-secrets',
    category: 'Packaging',
    title: 'No secrets in package',
    description:
      'API keys, tokens, and .env files are excluded from the zip.',
    check: 'manual',
    required: true,
  },
];
