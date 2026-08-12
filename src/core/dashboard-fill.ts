import path from 'node:path';
import type { CwsConfig, ManifestV3, PermissionAnalysis } from '../types.js';
import { formatPolicyReferencesBlock } from './policies.js';
import { readListingMeta } from './listing.js';
import { analyzePermissions } from './permissions.js';
import { diffPermissionsAgainstSnapshot } from './perm-diff.js';
import { extractWhatsNew } from './whatsnew.js';
import { pathExists, readTextFile } from '../utils/fs.js';
import { resolveManifestI18n } from '../utils/manifest.js';

export interface DashboardFillOptions {
  locale?: string;
  allLocales?: boolean;
  cwd?: string;
}

export interface DashboardFillResult {
  text: string;
  locales: string[];
  warnings: string[];
}

const SECTION = (title: string) => `=== ${title} ===`;

/** Extract per-permission copy from store/permissions.md (`### \`perm\`` sections). */
export function parsePermissionsMarkdown(content: string): Map<string, string> {
  const map = new Map<string, string>();
  const sections = content.split(/^###\s+`/m).slice(1);
  for (const section of sections) {
    const endBacktick = section.indexOf('`');
    if (endBacktick === -1) continue;
    const permission = section.slice(0, endBacktick).trim();
    let body = section.slice(endBacktick + 1);
    body = body.replace(/^\s*\([^)]*\)\s*\n?/, '');
    const text = body.split(/^###\s/m)[0].split(/^##\s/m)[0].trim();
    if (permission && text) map.set(permission, text);
  }
  return map;
}

function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^[^.!?]+[.!?]/);
  return (match?.[0] ?? trimmed).trim();
}

function buildSinglePurposeShort(
  manifest: ManifestV3,
  shortDescription?: string,
): string {
  if (shortDescription?.trim()) return shortDescription.trim();
  if (manifest.description?.trim()) return firstSentence(manifest.description);
  return `${manifest.name ?? 'This extension'} provides a focused browser enhancement aligned with its store listing.`;
}

function buildSinglePurposeDetailed(
  manifest: ManifestV3,
  short: string,
): string {
  if (manifest.description?.trim() && manifest.description.trim() !== short) {
    return manifest.description.trim();
  }
  const name = manifest.name ?? 'This extension';
  return `${name} has a single, narrow purpose: ${short} All features support that one user workflow and are described in the store listing.`;
}

function extractPrivacySummary(markdown: string): string {
  const overview = markdown.match(
    /##\s+Overview\s*\n+([\s\S]*?)(?=\n##\s|\n---|\Z)/i,
  );
  if (overview?.[1]) {
    return overview[1]
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('**Public URL:**'))
      .join('\n')
      .trim();
  }
  const paragraphs = markdown
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith('#') && !p.startsWith('---'));
  return paragraphs[0] ?? 'See privacy policy for data handling details.';
}

function permissionJustification(
  item: PermissionAnalysis,
  custom?: Map<string, string>,
): string {
  return custom?.get(item.permission) ?? item.recommendedJustification;
}

function formatShortDescription(text: string): { line: string; ok: boolean } {
  const len = text.length;
  const status = len <= 132 ? 'OK' : `OVER LIMIT by ${len - 132}`;
  return {
    line: `${text}\n(${len}/132 characters — ${status})`,
    ok: len <= 132,
  };
}

async function buildLocaleBlock(
  config: CwsConfig,
  manifest: ManifestV3,
  perms: PermissionAnalysis[],
  customJustifications: Map<string, string>,
  locale: string,
  cwd: string,
  prefix: string,
): Promise<{ lines: string[]; warnings: string[] }> {
  const lines: string[] = [];
  const warnings: string[] = [];
  const meta = await readListingMeta(config, locale, cwd);
  const short = buildSinglePurposeShort(manifest, meta.shortDescription);
  const detailed = buildSinglePurposeDetailed(manifest, short);

  lines.push(SECTION(`${prefix}SINGLE PURPOSE (short)`));
  lines.push(short);
  lines.push('');
  lines.push(SECTION(`${prefix}SINGLE PURPOSE (detailed)`));
  lines.push(detailed);
  lines.push('');

  if (locale === (config.defaultLocale ?? 'en') || !prefix) {
    for (const item of perms) {
      lines.push(SECTION(`${prefix}PERMISSION: ${item.permission}`));
      lines.push(permissionJustification(item, customJustifications));
      lines.push('');
    }
  }

  if (meta.shortDescription || meta.name) {
    const shortDesc = meta.shortDescription ?? short;
    const formatted = formatShortDescription(shortDesc);
    lines.push(SECTION(`${prefix}SHORT DESCRIPTION (132 char limit)`));
    lines.push(formatted.line);
    lines.push('');
    if (!formatted.ok) {
      warnings.push(
        `${locale} shortDescription exceeds 132 characters (${shortDesc.length})`,
      );
    }
  }

  return { lines, warnings };
}

export async function buildDashboardFill(
  config: CwsConfig,
  manifest: ManifestV3,
  options: DashboardFillOptions = {},
): Promise<DashboardFillResult> {
  const cwd = options.cwd ?? process.cwd();
  const sourceDir = path.resolve(cwd, config.sourceDir ?? './dist');
  manifest = await resolveManifestI18n(manifest, sourceDir);
  const perms = analyzePermissions(manifest);
  const diff = await diffPermissionsAgainstSnapshot(
    config.sourceDir ?? './dist',
    cwd,
  );

  let customJustifications = new Map<string, string>();
  const permPath = path.resolve(cwd, config.permissionsPath ?? './store/permissions.md');
  if (await pathExists(permPath)) {
    customJustifications = parsePermissionsMarkdown(await readTextFile(permPath));
  }

  const configuredLocales = config.locales ?? Object.keys(config.listing ?? {});
  const defaultLocale = config.defaultLocale ?? 'en';
  const locales = options.allLocales
    ? [...new Set([defaultLocale, ...configuredLocales])]
    : [options.locale ?? defaultLocale];

  const warnings: string[] = [];
  const blocks: string[] = [];

  blocks.push(
    `Chrome Web Store Developer Dashboard — paste fields`,
    `${manifest.name ?? 'Extension'} v${manifest.version ?? '?'}`,
    `Generated by cws dashboard-fill`,
    '',
  );

  for (const locale of locales) {
    const prefix = locales.length > 1 ? `[${locale}] ` : '';
    const { lines, warnings: localeWarnings } = await buildLocaleBlock(
      config,
      manifest,
      perms,
      customJustifications,
      locale,
      cwd,
      prefix,
    );
    blocks.push(...lines);
    warnings.push(...localeWarnings);
  }

  // Privacy / data (shared, English)
  blocks.push(SECTION('PRIVACY / DATA USAGE'));
  const privacyPath = path.resolve(
    cwd,
    config.privacyPolicyPath ?? './store/privacy.md',
  );
  if (await pathExists(privacyPath)) {
    blocks.push(extractPrivacySummary(await readTextFile(privacyPath)));
  } else {
    blocks.push(
      'Complete the Privacy practices section to match your extension behavior. No local privacy.md found — run `cws prepare --privacy`.',
    );
  }
  blocks.push('');

  if (config.privacyPolicyUrl) {
    blocks.push(SECTION('PRIVACY POLICY URL'));
    blocks.push(config.privacyPolicyUrl);
    blocks.push('');
  }

  // Reviewer notes (combined paste block)
  let whatsNew = '';
  try {
    whatsNew = (await extractWhatsNew(config, { cwd })).text;
  } catch {
    whatsNew = `(Add release notes for ${manifest.version ?? 'this version'})`;
  }

  const singleShort = buildSinglePurposeShort(
    manifest,
    (await readListingMeta(config, defaultLocale, cwd)).shortDescription,
  );

  blocks.push(SECTION('REVIEWER NOTES'));
  blocks.push(
    'Single purpose:',
    singleShort,
    '',
    "What's new:",
    whatsNew,
    '',
    'Permission justifications:',
    ...perms.map(
      (p) =>
        `- ${p.permission}: ${permissionJustification(p, customJustifications)}`,
    ),
    '',
    'Permission changes since last pack:',
    !diff.baseline
      ? 'No baseline snapshot yet (run `cws pack` once).'
      : [
          diff.added.length
            ? `Added: ${diff.added.join(', ')}`
            : 'Added: none',
          diff.removed.length
            ? `Removed: ${diff.removed.join(', ')}`
            : 'Removed: none',
        ].join('\n'),
    '',
    'Notes for reviewers:',
    '- This update does not execute remote hosted code.',
    '- Privacy policy and listing metadata match the uploaded package.',
  );
  blocks.push('');

  blocks.push(SECTION('POLICY REFERENCES'));
  blocks.push(formatPolicyReferencesBlock());
  blocks.push('');

  return {
    text: blocks.join('\n').trimEnd() + '\n',
    locales,
    warnings,
  };
}
