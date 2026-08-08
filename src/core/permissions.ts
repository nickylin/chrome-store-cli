import type { ManifestV3, PermissionAnalysis } from '../types.js';

const CATALOG: Record<
  string,
  Omit<PermissionAnalysis, 'permission'>
> = {
  storage: {
    risk: 'low',
    category: 'storage',
    recommendedJustification:
      'Used to save user preferences locally on the device via chrome.storage.',
  },
  unlimitedStorage: {
    risk: 'medium',
    category: 'storage',
    recommendedJustification:
      'Required because the extension stores large user-generated datasets locally.',
  },
  tabs: {
    risk: 'medium',
    category: 'tabs',
    recommendedJustification:
      'Used to identify the active tab so the extension can apply its primary feature.',
  },
  activeTab: {
    risk: 'low',
    category: 'tabs',
    recommendedJustification:
      'Used only when the user invokes the extension, to access the current tab.',
  },
  scripting: {
    risk: 'medium',
    category: 'scripting',
    recommendedJustification:
      'Used to inject scripts required to implement the declared core feature.',
  },
  alarms: {
    risk: 'low',
    category: 'background',
    recommendedJustification: 'Used to schedule periodic background maintenance tasks.',
  },
  notifications: {
    risk: 'low',
    category: 'ui',
    recommendedJustification: 'Used to show optional notifications the user can disable.',
  },
  contextMenus: {
    risk: 'low',
    category: 'ui',
    recommendedJustification: 'Used to add right-click actions for the extension feature.',
  },
  identity: {
    risk: 'medium',
    category: 'identity',
    recommendedJustification: 'Used for optional account sign-in to sync user settings.',
  },
  cookies: {
    risk: 'high',
    category: 'sensitive',
    recommendedJustification:
      'Used to read cookies required for a specific authenticated workflow described in the listing.',
    notes: 'High scrutiny — document exact hosts and user benefit.',
  },
  history: {
    risk: 'high',
    category: 'sensitive',
    recommendedJustification:
      'Used only to power a user-facing history feature clearly described in the listing.',
    notes: 'Frequently rejected if not essential to single purpose.',
  },
  downloads: {
    risk: 'medium',
    category: 'files',
    recommendedJustification: 'Used to save exported files when the user requests a download.',
  },
  clipboardRead: {
    risk: 'medium',
    category: 'clipboard',
    recommendedJustification: 'Reads clipboard only when the user triggers a paste/import action.',
  },
  clipboardWrite: {
    risk: 'low',
    category: 'clipboard',
    recommendedJustification: 'Writes results to the clipboard when the user requests copy.',
  },
  '<all_urls>': {
    risk: 'high',
    category: 'host',
    recommendedJustification:
      'Broad host access is required because the feature works on arbitrary user-chosen pages.',
    notes: 'Prefer explicit hosts or activeTab whenever possible.',
  },
  '*://*/*': {
    risk: 'high',
    category: 'host',
    recommendedJustification:
      'Broad host access is required because the feature works on arbitrary user-chosen pages.',
    notes: 'Prefer explicit hosts or activeTab whenever possible.',
  },
  webRequest: {
    risk: 'high',
    category: 'network',
    recommendedJustification:
      'Used to inspect requests solely for the declared blocking/filtering feature.',
  },
  declarativeNetRequest: {
    risk: 'medium',
    category: 'network',
    recommendedJustification:
      'Used for rule-based network filtering that implements the extension’s primary purpose.',
  },
};

export function analyzePermissions(manifest: ManifestV3): PermissionAnalysis[] {
  const raw = [
    ...(manifest.permissions ?? []),
    ...(manifest.host_permissions ?? []),
    ...(manifest.optional_permissions ?? []),
  ];

  return raw.map((permission) => {
    const known = CATALOG[permission];
    if (known) {
      return { permission, ...known };
    }
    if (permission.includes('://') || permission.startsWith('<')) {
      return {
        permission,
        risk: 'high' as const,
        category: 'host',
        recommendedJustification: `Host permission for ${permission} is required for the feature that operates on this origin.`,
        notes: 'Explain the exact user-facing action that needs this host.',
      };
    }
    return {
      permission,
      risk: 'medium' as const,
      category: 'other',
      recommendedJustification: `Required to implement a core feature that depends on the "${permission}" permission.`,
    };
  });
}

export function formatPermissionsMarkdown(items: PermissionAnalysis[]): string {
  if (items.length === 0) {
    return '_No permissions declared in manifest.json._\n';
  }
  return items
    .map((item) => {
      const risk = item.risk.toUpperCase();
      const notes = item.notes ? `\n\n> Note: ${item.notes}` : '';
      return `### \`${item.permission}\` (${risk} · ${item.category})\n\n${item.recommendedJustification}${notes}\n`;
    })
    .join('\n');
}
