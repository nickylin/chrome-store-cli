import path from 'node:path';
import { copyFile, readdir, writeFile } from 'node:fs/promises';
import type { CwsConfig, ListingLocaleConfig } from '../types.js';
import { validateScreenshots } from './assets.js';
import {
  createPlaceholderImage,
  encodePng,
} from '../utils/png.js';
import {
  ensureDir,
  pathExists,
  readJsonFile,
  readTextFile,
  writeJsonFile,
  writeTextFile,
} from '../utils/fs.js';

export interface ListingLocaleResolved {
  locale: string;
  isDefault: boolean;
  name?: string;
  shortDescription?: string;
  descriptionPath: string;
  screenshotsDir: string;
  promoVideoUrl?: string;
  metaPath: string;
}

export interface ExtensionLocaleInfo {
  locale: string;
  messagesPath: string;
  name?: string;
  description?: string;
}

export function listingRoot(cwd = process.cwd()): string {
  return path.resolve(cwd, 'store/listing');
}

export function defaultListingPaths(locale: string): {
  descriptionPath: string;
  screenshotsDir: string;
  metaPath: string;
} {
  return {
    descriptionPath: `./store/listing/${locale}/description.md`,
    screenshotsDir: `./store/listing/${locale}/screenshots`,
    metaPath: `./store/listing/${locale}/meta.json`,
  };
}

/** Detect `_locales/*` from built extension (drives CWS dashboard locale dropdown). */
export async function detectExtensionLocales(
  sourceDir: string,
): Promise<ExtensionLocaleInfo[]> {
  const localesDir = path.join(sourceDir, '_locales');
  if (!(await pathExists(localesDir))) return [];

  const entries = await readdir(localesDir, { withFileTypes: true });
  const result: ExtensionLocaleInfo[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const messagesPath = path.join(localesDir, entry.name, 'messages.json');
    if (!(await pathExists(messagesPath))) continue;
    let name: string | undefined;
    let description: string | undefined;
    try {
      const messages = await readJsonFile<
        Record<string, { message?: string }>
      >(messagesPath);
      name =
        messages.extName?.message ??
        messages.appName?.message ??
        messages.name?.message;
      description =
        messages.extDescription?.message ??
        messages.appDesc?.message ??
        messages.description?.message;
    } catch {
      /* ignore parse errors */
    }
    result.push({
      locale: entry.name,
      messagesPath,
      name,
      description,
    });
  }
  return result.sort((a, b) => a.locale.localeCompare(b.locale));
}

export function resolveConfiguredLocales(config: CwsConfig): string[] {
  const fromLocales = config.locales ?? [];
  const fromListing = Object.keys(config.listing ?? {});
  const defaultLocale = config.defaultLocale ?? 'en';
  const set = new Set<string>([defaultLocale, ...fromLocales, ...fromListing]);
  return [...set];
}

export function resolveListingLocale(
  config: CwsConfig,
  locale: string,
): ListingLocaleResolved {
  const defaults = defaultListingPaths(locale);
  const entry: ListingLocaleConfig = config.listing?.[locale] ?? {};
  const isDefault =
    locale === (config.defaultLocale ?? config.locales?.[0] ?? 'en');

  // Prefer explicit listing.* paths; otherwise official store/listing/<locale>/ layout.
  // Top-level descriptionPath / screenshotsDir remain global/shared fallbacks (not per-locale).
  const descriptionPath = entry.descriptionPath ?? defaults.descriptionPath;
  const screenshotsDir = entry.screenshotsDir ?? defaults.screenshotsDir;

  return {
    locale,
    isDefault,
    name: entry.name,
    shortDescription: entry.shortDescription,
    descriptionPath,
    screenshotsDir,
    promoVideoUrl: entry.promoVideoUrl,
    metaPath: defaults.metaPath,
  };
}

export async function readListingMeta(
  config: CwsConfig,
  locale: string,
  cwd = process.cwd(),
): Promise<ListingLocaleConfig> {
  const resolved = resolveListingLocale(config, locale);
  const metaAbs = path.resolve(cwd, resolved.metaPath);
  let meta: ListingLocaleConfig = {};
  if (await pathExists(metaAbs)) {
    meta = await readJsonFile<ListingLocaleConfig>(metaAbs);
  }
  return {
    name: resolved.name ?? meta.name,
    shortDescription: resolved.shortDescription ?? meta.shortDescription,
    descriptionPath: resolved.descriptionPath,
    screenshotsDir: resolved.screenshotsDir,
    promoVideoUrl: resolved.promoVideoUrl ?? meta.promoVideoUrl,
  };
}

export async function scaffoldListingLocale(
  config: CwsConfig,
  locale: string,
  options: {
    force?: boolean;
    seedFromExtension?: ExtensionLocaleInfo;
    copyScreenshotsFrom?: string;
  } = {},
  cwd = process.cwd(),
): Promise<{ created: string[]; skipped: string[] }> {
  const created: string[] = [];
  const skipped: string[] = [];
  const resolved = resolveListingLocale(config, locale);
  const descAbs = path.resolve(cwd, resolved.descriptionPath);
  const shotsAbs = path.resolve(cwd, resolved.screenshotsDir);
  const metaAbs = path.resolve(cwd, resolved.metaPath);

  await ensureDir(path.dirname(descAbs));
  await ensureDir(shotsAbs);

  const seedName =
    options.seedFromExtension?.name ??
    resolved.name ??
    `Extension (${locale})`;
  const seedShort =
    options.seedFromExtension?.description ??
    resolved.shortDescription ??
    '';

  if ((await pathExists(metaAbs)) && !options.force) {
    skipped.push(metaAbs);
  } else {
    const meta: ListingLocaleConfig = {
      name: seedName,
      shortDescription: seedShort.slice(0, 132),
      descriptionPath: resolved.descriptionPath,
      screenshotsDir: resolved.screenshotsDir,
      promoVideoUrl: resolved.promoVideoUrl ?? '',
    };
    await writeJsonFile(metaAbs, meta);
    created.push(metaAbs);
  }

  if ((await pathExists(descAbs)) && !options.force) {
    skipped.push(descAbs);
  } else {
    await writeTextFile(
      descAbs,
      `# ${seedName}\n\n` +
        `> Chrome Web Store **detailed description** for locale \`${locale}\`.\n` +
        `> Paste into Developer Dashboard → Store listing → language \`${locale}\`.\n\n` +
        (seedShort ? `${seedShort}\n\n` : '') +
        `## Features\n\n- Feature 1\n- Feature 2\n- Feature 3\n\n` +
        `## How to use\n\n1. Install\n2. Open the popup\n3. Use the main action\n\n` +
        `---\n_Generated by chrome-store-cli listing scaffold. Customize before publishing._\n`,
    );
    created.push(descAbs);
  }

  // Screenshot placeholders
  const targets = [
    { name: `screenshot-${locale}-1280x800.png`, w: 1280, h: 800 },
    { name: `screenshot-${locale}-640x400.png`, w: 640, h: 400 },
  ];
  for (const t of targets) {
    const abs = path.join(shotsAbs, t.name);
    if ((await pathExists(abs)) && !options.force) {
      skipped.push(abs);
      continue;
    }
    if (options.copyScreenshotsFrom) {
      const altName = t.name.replace(`-${locale}-`, '-');
      const candidates = [
        path.join(options.copyScreenshotsFrom, t.name),
        path.join(options.copyScreenshotsFrom, altName),
        path.join(options.copyScreenshotsFrom, `screenshot-${t.w}x${t.h}.png`),
      ];
      const src = (
        await Promise.all(
          candidates.map(async (p) => ((await pathExists(p)) ? p : null)),
        )
      ).find(Boolean);
      if (src) {
        await copyFile(src, abs);
        created.push(abs);
        continue;
      }
    }
    await writeFile(
      abs,
      encodePng(
        createPlaceholderImage(t.w, t.h, {
          title: `${locale} screenshot`,
        }),
      ),
    );
    created.push(abs);
  }

  const readme = path.join(shotsAbs, 'README.md');
  if (!(await pathExists(readme)) || options.force) {
    await writeTextFile(
      readme,
      `# Localized screenshots — ${locale}

Official Chrome Web Store rules:

- Upload these under **Store listing → language \`${locale}\` → Localized screenshots**
- Accepted sizes: **1280×800** or **640×400**
- If omitted, CWS falls back to global screenshots
- Small promo tile / marquee are **global only** (not localizable)

Replace placeholders with real UI screenshots for this language.
`,
    );
    created.push(readme);
  }

  return { created, skipped };
}

export async function checkListingLocale(
  config: CwsConfig,
  locale: string,
  cwd = process.cwd(),
): Promise<
  Array<{
    id: string;
    status: 'pass' | 'fail' | 'warn' | 'missing';
    message: string;
    path?: string;
    requirement?: string;
  }>
> {
  const items: Array<{
    id: string;
    status: 'pass' | 'fail' | 'warn' | 'missing';
    message: string;
    path?: string;
    requirement?: string;
  }> = [];
  const resolved = resolveListingLocale(config, locale);
  const meta = await readListingMeta(config, locale, cwd);
  const descAbs = path.resolve(cwd, resolved.descriptionPath);
  const shotsAbs = path.resolve(cwd, resolved.screenshotsDir);

  if (!meta.name && !meta.shortDescription) {
    items.push({
      id: `listing-${locale}-meta`,
      status: 'warn',
      message: `Listing meta incomplete for ${locale} (name / shortDescription)`,
      path: path.resolve(cwd, resolved.metaPath),
      requirement: 'Dashboard localized title + short description',
    });
  } else {
    const short = meta.shortDescription ?? '';
    if (short && short.length > 132) {
      items.push({
        id: `listing-${locale}-short`,
        status: 'warn',
        message: `${locale} shortDescription is ${short.length} chars (limit 132)`,
        requirement: '≤ 132 characters',
      });
    } else {
      items.push({
        id: `listing-${locale}-meta`,
        status: 'pass',
        message: `${locale} listing meta present${meta.name ? `: ${meta.name}` : ''}`,
        path: path.resolve(cwd, resolved.metaPath),
      });
    }
  }

  const legacyDesc =
    resolved.isDefault && config.descriptionPath
      ? path.resolve(cwd, config.descriptionPath)
      : null;
  const descExists = await pathExists(descAbs);
  const legacyExists = legacyDesc ? await pathExists(legacyDesc) : false;
  if (descExists || legacyExists) {
    const used = descExists ? descAbs : legacyDesc!;
    const text = await readTextFile(used);
    const stubby = /Generated by chrome-store-cli|Feature 1/i.test(text);
    items.push({
      id: `listing-${locale}-description`,
      status: stubby ? 'warn' : 'pass',
      message: stubby
        ? `${locale} detailed description still looks like a stub`
        : `${locale} detailed description present${descExists ? '' : ' (legacy path)'}`,
      path: used,
      requirement: 'Dashboard localized detailed description',
    });
  } else {
    items.push({
      id: `listing-${locale}-description`,
      status: 'missing',
      message: `${locale} detailed description missing`,
      path: descAbs,
      requirement: 'Dashboard localized detailed description',
    });
  }

  const shotIssues = await validateScreenshots(
    { screenshotsDir: resolved.screenshotsDir } as CwsConfig,
    cwd,
  );
  const shotOk = shotIssues.filter((i) => i.code === 'screenshot-ok');
  if (shotOk.length) {
    items.push({
      id: `listing-${locale}-screenshots`,
      status: 'pass',
      message: `${locale}: ${shotOk.length} valid localized screenshot(s)`,
      path: shotsAbs,
      requirement: 'Localized screenshots 1280×800 or 640×400',
    });
  } else {
    const globalDir = config.screenshotsDir ?? './store/screenshots';
    const globalIssues = await validateScreenshots(
      { screenshotsDir: globalDir } as CwsConfig,
      cwd,
    );
    const globalOk = globalIssues.filter((i) => i.code === 'screenshot-ok');
    if (globalOk.length) {
      items.push({
        id: `listing-${locale}-screenshots`,
        status: resolved.isDefault ? 'pass' : 'warn',
        message: resolved.isDefault
          ? `${locale}: using ${globalOk.length} global screenshot(s) (no localized set)`
          : `${locale}: no localized screenshots — CWS will fall back to global`,
        path: shotsAbs,
        requirement: 'Optional localized screenshots (recommended)',
      });
    } else {
      items.push({
        id: `listing-${locale}-screenshots`,
        status: resolved.isDefault ? 'fail' : 'warn',
        message: resolved.isDefault
          ? `${locale}: no localized or global screenshots`
          : `${locale}: no localized screenshots (and no global fallback yet)`,
        path: shotsAbs,
        requirement: 'Screenshots 1280×800 or 640×400',
      });
    }
  }

  if (meta.promoVideoUrl) {
    items.push({
      id: `listing-${locale}-video`,
      status: 'pass',
      message: `${locale} promo video URL set`,
      requirement: 'Optional localized YouTube URL',
    });
  }

  return items;
}

export async function buildListingConfigOverlay(
  locales: string[],
  defaultLocale: string,
): Promise<{
  defaultLocale: string;
  locales: string[];
  listing: Record<string, ListingLocaleConfig>;
  screenshotsDir: string;
}> {
  const listing: Record<string, ListingLocaleConfig> = {};
  for (const locale of locales) {
    const paths = defaultListingPaths(locale);
    listing[locale] = {
      name: '',
      shortDescription: '',
      descriptionPath: paths.descriptionPath,
      screenshotsDir: paths.screenshotsDir,
      promoVideoUrl: '',
    };
  }
  return {
    defaultLocale,
    locales,
    listing,
    screenshotsDir: './store/listing/_global/screenshots',
  };
}

export const LISTING_REQUIREMENTS = [
  'Extension `_locales/<code>` enables that language in the CWS dashboard dropdown',
  'Per locale: detailed description (dashboard Store listing)',
  'Per locale: localized screenshots (1280×800 or 640×400); else global fallback',
  'Per locale: optional localized promo video URL',
  'Global only: small promo tile (440×280) and marquee (not localizable)',
  'Keep feature set consistent across locales (policy)',
];

export interface ListingSyncReport {
  extensionLocales: ExtensionLocaleInfo[];
  configuredLocales: string[];
  missingInConfig: string[];
  missingInExtension: string[];
  scaffolded: string[];
  skipped: string[];
  suggestedConfig: {
    defaultLocale: string;
    locales: string[];
    listing: Record<string, ListingLocaleConfig>;
  };
}

/**
 * Align store/listing/* with extension `_locales/*` (official CWS model).
 * Optionally scaffold missing listing locale folders.
 */
export async function syncListingLocales(
  config: CwsConfig,
  options: { scaffold?: boolean; force?: boolean } = {},
  cwd = process.cwd(),
): Promise<ListingSyncReport> {
  const sourceDir = path.resolve(cwd, config.sourceDir ?? './dist');
  const extensionLocales = await detectExtensionLocales(sourceDir);
  const configuredLocales = resolveConfiguredLocales(config);
  const extCodes = extensionLocales.map((l) => l.locale);
  const missingInConfig = extCodes.filter((l) => !configuredLocales.includes(l));
  const missingInExtension = configuredLocales.filter(
    (l) => extCodes.length > 0 && !extCodes.includes(l),
  );

  const allLocales = [...new Set([...configuredLocales, ...extCodes])];
  const defaultLocale =
    config.defaultLocale ??
    (extCodes.includes('en') ? 'en' : (extCodes[0] ?? 'en'));

  const scaffolded: string[] = [];
  const skipped: string[] = [];
  if (options.scaffold) {
    for (const locale of allLocales) {
      const seed = extensionLocales.find((l) => l.locale === locale);
      const result = await scaffoldListingLocale(
        config,
        locale,
        { force: options.force, seedFromExtension: seed },
        cwd,
      );
      scaffolded.push(...result.created);
      skipped.push(...result.skipped);
    }
  }

  const listing: Record<string, ListingLocaleConfig> = {
    ...(config.listing ?? {}),
  };
  for (const locale of allLocales) {
    const paths = defaultListingPaths(locale);
    const seed = extensionLocales.find((l) => l.locale === locale);
    listing[locale] = {
      name: listing[locale]?.name || seed?.name || '',
      shortDescription:
        listing[locale]?.shortDescription ||
        (seed?.description ?? '').slice(0, 132),
      descriptionPath: listing[locale]?.descriptionPath ?? paths.descriptionPath,
      screenshotsDir: listing[locale]?.screenshotsDir ?? paths.screenshotsDir,
      promoVideoUrl: listing[locale]?.promoVideoUrl ?? '',
    };
  }

  return {
    extensionLocales,
    configuredLocales,
    missingInConfig,
    missingInExtension,
    scaffolded,
    skipped,
    suggestedConfig: {
      defaultLocale,
      locales: allLocales,
      listing,
    },
  };
}
