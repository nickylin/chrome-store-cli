import path from 'node:path';
import type { ManifestV3 } from '../types.js';
import { pathExists, readJsonFile } from './fs.js';

export async function loadManifest(sourceDir: string): Promise<ManifestV3> {
  const manifestPath = path.join(sourceDir, 'manifest.json');
  if (!(await pathExists(manifestPath))) {
    throw new Error(`manifest.json not found in ${sourceDir}`);
  }
  return readJsonFile<ManifestV3>(manifestPath);
}

export interface ManifestValidationIssue {
  level: 'error' | 'warn';
  message: string;
}

export function validateManifest(manifest: ManifestV3): ManifestValidationIssue[] {
  const issues: ManifestValidationIssue[] = [];

  if (manifest.manifest_version !== 3) {
    issues.push({
      level: 'error',
      message: `manifest_version must be 3 (found: ${manifest.manifest_version ?? 'missing'})`,
    });
  }

  if (!manifest.name || typeof manifest.name !== 'string') {
    issues.push({ level: 'error', message: 'manifest.name is required' });
  }

  if (!manifest.version || typeof manifest.version !== 'string') {
    issues.push({ level: 'error', message: 'manifest.version is required' });
  } else if (!/^\d+(\.\d+){0,3}$/.test(manifest.version)) {
    issues.push({
      level: 'warn',
      message: `manifest.version "${manifest.version}" may be invalid (expected like 1.0.0)`,
    });
  }

  if (!manifest.description) {
    issues.push({
      level: 'warn',
      message: 'manifest.description is recommended for Chrome Web Store listing',
    });
  }

  if (!manifest.icons || Object.keys(manifest.icons).length === 0) {
    issues.push({
      level: 'warn',
      message: 'manifest.icons is recommended (128px icon required by the store)',
    });
  } else if (!manifest.icons['128']) {
    issues.push({
      level: 'warn',
      message: 'A 128px icon (icons["128"]) is required by Chrome Web Store',
    });
  }

  const permissions = [
    ...(manifest.permissions ?? []),
    ...(manifest.host_permissions ?? []),
    ...(manifest.optional_permissions ?? []),
  ];

  if (permissions.includes('<all_urls>') || permissions.includes('*://*/*')) {
    issues.push({
      level: 'warn',
      message:
        'Broad host permissions detected — expect stricter review; document justification clearly',
    });
  }

  return issues;
}
