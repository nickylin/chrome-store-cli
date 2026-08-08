import path from 'node:path';
import type { CwsConfig, PermissionAnalysis } from '../types.js';
import { validateStoreAssets, type AssetIssue } from './assets.js';
import { runChecklist, summarizeChecklist } from './checklist/runner.js';
import type { ChecklistResult } from '../types.js';
import { packExtension } from './packager.js';
import { analyzePermissions } from './permissions.js';
import { loadManifest } from '../utils/manifest.js';
import { pathExists } from '../utils/fs.js';

export interface PreflightSection {
  name: string;
  ok: boolean;
  errors: number;
  warnings: number;
  details: string[];
}

export interface PreflightReport {
  ok: boolean;
  sections: PreflightSection[];
  checklist?: {
    results: ChecklistResult[];
    summary: ReturnType<typeof summarizeChecklist>;
  };
  permissions?: PermissionAnalysis[];
  assets?: AssetIssue[];
}

export interface PreflightOptions {
  skipChecklist?: boolean;
  skipPack?: boolean;
  skipAssets?: boolean;
  skipPermissions?: boolean;
  skipScan?: boolean;
  checkPrivacyUrl?: boolean;
}

export async function runPreflight(
  config: CwsConfig,
  options: PreflightOptions = {},
): Promise<PreflightReport> {
  const sections: PreflightSection[] = [];
  let checklistResults: ChecklistResult[] | undefined;
  let checklistSummary: ReturnType<typeof summarizeChecklist> | undefined;
  let permissions: PermissionAnalysis[] | undefined;
  let assets: AssetIssue[] | undefined;

  // 1) Basic readiness
  {
    const details: string[] = [];
    let errors = 0;
    let warnings = 0;
    const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
    if (!(await pathExists(sourceDir))) {
      errors += 1;
      details.push(`sourceDir missing: ${sourceDir}`);
    } else if (!(await pathExists(path.join(sourceDir, 'manifest.json')))) {
      errors += 1;
      details.push(`manifest.json missing in ${sourceDir}`);
    } else {
      details.push(`sourceDir ok: ${sourceDir}`);
    }

    if (!config.extensionId || !config.publisherId) {
      warnings += 1;
      details.push('Chrome extensionId/publisherId incomplete (needed for upload)');
    }
    if (!config.clientId || !config.clientSecret || !config.refreshToken) {
      warnings += 1;
      details.push('Chrome OAuth credentials incomplete (needed for upload/publish)');
    }

    sections.push({
      name: 'readiness',
      ok: errors === 0,
      errors,
      warnings,
      details,
    });
  }

  // 2) Assets
  if (!options.skipAssets) {
    assets = await validateStoreAssets(config, {
      checkPrivacyUrl: options.checkPrivacyUrl,
    });
    const errors = assets.filter((a) => a.level === 'error').length;
    const warnings = assets.filter((a) => a.level === 'warn').length;
    sections.push({
      name: 'assets',
      ok: errors === 0,
      errors,
      warnings,
      details: assets
        .filter((a) => a.level !== 'info')
        .map((a) => `[${a.level}] ${a.message}`),
    });
  }

  // 3) Permissions risk summary
  if (!options.skipPermissions) {
    const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
    const details: string[] = [];
    let errors = 0;
    let warnings = 0;
    try {
      if (await pathExists(path.join(sourceDir, 'manifest.json'))) {
        const manifest = await loadManifest(sourceDir);
        permissions = analyzePermissions(manifest);
        const high = permissions.filter((p) => p.risk === 'high');
        const medium = permissions.filter((p) => p.risk === 'medium');
        if (high.length) {
          warnings += high.length;
          details.push(
            `High-risk permissions: ${high.map((p) => p.permission).join(', ')}`,
          );
        }
        if (medium.length) {
          details.push(
            `Medium-risk permissions: ${medium.map((p) => p.permission).join(', ')}`,
          );
        }
        if (!permissions.length) details.push('No permissions declared');
        else details.push(`${permissions.length} permission(s) analyzed`);
      } else {
        warnings += 1;
        details.push('Skipped — no manifest');
      }
    } catch (err) {
      errors += 1;
      details.push(err instanceof Error ? err.message : String(err));
    }
    sections.push({
      name: 'permissions',
      ok: errors === 0,
      errors,
      warnings,
      details,
    });
  }

  // 4) Checklist
  if (!options.skipChecklist) {
    checklistResults = await runChecklist(config);
    checklistSummary = summarizeChecklist(checklistResults);
    sections.push({
      name: 'checklist',
      ok: checklistSummary.requiredFailed === 0,
      errors: checklistSummary.requiredFailed,
      warnings: checklistSummary.warn + checklistSummary.fail - checklistSummary.requiredFailed,
      details: [
        `${checklistSummary.pass} passed, ${checklistSummary.fail} failed, ${checklistSummary.manual} manual`,
      ],
    });
  }

  // 5) Static scan
  if (!options.skipScan) {
    const { scanExtension } = await import('./scan.js');
    const findings = await scanExtension(config);
    const errors = findings.filter((f) => f.level === 'error').length;
    const warnings = findings.filter((f) => f.level === 'warn').length;
    sections.push({
      name: 'scan',
      ok: errors === 0,
      errors,
      warnings,
      details: findings
        .filter((f) => f.level !== 'info')
        .map((f) => `[${f.level}] ${f.code}: ${f.message}`),
    });
  }

  // 6) Pack dry-run
  if (!options.skipPack) {
    const details: string[] = [];
    let errors = 0;
    let warnings = 0;
    try {
      const result = await packExtension({
        sourceDir: config.sourceDir ?? './dist',
        outPath: path.resolve(
          process.cwd(),
          `.cws-preflight-${config.zipName ?? 'extension.zip'}`,
        ),
        exclude: config.exclude,
        dryRun: true,
      });
      details.push(`Would pack ${result.fileCount} files`);
      details.push(`${result.manifest.name}@${result.manifest.version}`);
    } catch (err) {
      errors += 1;
      details.push(err instanceof Error ? err.message : String(err));
    }
    sections.push({
      name: 'pack-dry-run',
      ok: errors === 0,
      errors,
      warnings,
      details,
    });
  }

  const ok = sections.every((s) => s.ok);
  return {
    ok,
    sections,
    checklist: checklistResults && checklistSummary
      ? { results: checklistResults, summary: checklistSummary }
      : undefined,
    permissions,
    assets,
  };
}
