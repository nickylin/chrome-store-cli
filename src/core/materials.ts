import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import type { CwsConfig, ManifestV3 } from '../types.js';
import {
  validateManifestIcons,
  validateScreenshots,
  validateStoreAssets,
  type AssetIssue,
  readImageSize,
} from './assets.js';
import { prepareTemplates } from './templates/index.js';
import {
  checkListingLocale,
  detectExtensionLocales,
  LISTING_REQUIREMENTS,
  resolveConfiguredLocales,
  resolveListingLocale,
  scaffoldListingLocale,
  syncListingLocales,
} from './listing.js';
import {
  createPlaceholderImage,
  createSolidPng,
  decodePng,
  encodePng,
  resizeNearest,
} from '../utils/png.js';
import {
  ensureDir,
  pathExists,
  readJsonFile,
  readTextFile,
  writeJsonFile,
  writeTextFile,
} from '../utils/fs.js';
import { loadManifest } from '../utils/manifest.js';

export interface MaterialsCheckItem {
  id: string;
  status: 'pass' | 'fail' | 'warn' | 'missing';
  message: string;
  path?: string;
  requirement?: string;
}

export interface MaterialsCheckReport {
  ok: boolean;
  items: MaterialsCheckItem[];
  requirements: string[];
}

export const MATERIAL_REQUIREMENTS = [
  'Store icon: PNG 128×128 (manifest.icons["128"]) — also recommend 16/32/48',
  'Extension icons: transparent RGBA PNG (no solid app-tile background; alpha at corners)',
  'Global screenshots: PNG/JPEG at 1280×800 or 640×400 (fallback for all locales)',
  'Per-locale listing: detailed description + optional localized screenshots / promo video',
  'Promo tile (optional, global only): 440×280 PNG in store/promo/',
  'Shared copy: privacy / permissions markdown',
  'Short description: ≤ 132 chars (per locale in listing meta or manifest.description)',
  ...LISTING_REQUIREMENTS,
];

export async function checkMaterials(
  config: CwsConfig,
  cwd = process.cwd(),
): Promise<MaterialsCheckReport> {
  const items: MaterialsCheckItem[] = [];
  const sourceDir = path.resolve(cwd, config.sourceDir ?? './dist');

  // Icons
  if (await pathExists(path.join(sourceDir, 'manifest.json'))) {
    const manifest = await loadManifest(sourceDir);
    const iconIssues = await validateManifestIcons(sourceDir, manifest);
    const iconErrors = iconIssues.filter((i) => i.level === 'error');
    const iconWarns = iconIssues.filter(
      (i) =>
        i.level === 'warn' &&
        i.code !== 'icon-no-alpha-channel' &&
        i.code !== 'icon-solid-background',
    );
    const iconTransparencyWarns = iconIssues.filter(
      (i) =>
        i.level === 'warn' &&
        (i.code === 'icon-no-alpha-channel' || i.code === 'icon-solid-background'),
    );
    if (iconErrors.length) {
      items.push({
        id: 'icons',
        status: 'fail',
        message: iconErrors[0]!.message,
        path: iconErrors[0]!.path,
        requirement: '128×128 PNG in manifest.icons',
      });
    } else if (iconWarns.length) {
      items.push({
        id: 'icons',
        status: 'warn',
        message: iconWarns[0]!.message,
        requirement: '128×128 PNG in manifest.icons',
      });
    } else {
      items.push({
        id: 'icons',
        status: 'pass',
        message: 'Icon assets look valid',
        requirement: '128×128 PNG in manifest.icons',
      });
    }

    if (iconTransparencyWarns.length) {
      items.push({
        id: 'icons-transparency',
        status: 'warn',
        message: iconTransparencyWarns[0]!.message,
        path: iconTransparencyWarns[0]!.path,
        requirement: 'Transparent RGBA PNG (16/32/48/128)',
      });
    } else if (iconIssues.some((i) => i.code === 'icon-transparency-ok')) {
      items.push({
        id: 'icons-transparency',
        status: 'pass',
        message: 'Extension icons use transparent RGBA PNG',
        requirement: 'Transparent RGBA PNG (16/32/48/128)',
      });
    } else if (!iconErrors.length) {
      items.push({
        id: 'icons-transparency',
        status: 'warn',
        message:
          'Could not verify icon transparency — ensure 16/32/48/128 PNGs export with alpha',
        requirement: 'Transparent RGBA PNG (16/32/48/128)',
      });
    }

    const desc = manifest.description ?? '';
    if (!desc) {
      items.push({
        id: 'short-description',
        status: 'fail',
        message: 'manifest.description is empty',
        requirement: '≤ 132 characters',
      });
    } else if (desc.length > 132) {
      items.push({
        id: 'short-description',
        status: 'warn',
        message: `manifest.description is ${desc.length} chars (store limit 132)`,
        requirement: '≤ 132 characters',
      });
    } else {
      items.push({
        id: 'short-description',
        status: 'pass',
        message: `Short description ok (${desc.length}/132)`,
        requirement: '≤ 132 characters',
      });
    }
  } else {
    items.push({
      id: 'icons',
      status: 'missing',
      message: `No manifest in ${sourceDir}`,
      requirement: 'Built extension with icons',
    });
  }

  // Global screenshots (CWS fallback)
  const shotIssues = await validateScreenshots(config, cwd);
  const shotErrors = shotIssues.filter((i) => i.level === 'error');
  const shotOk = shotIssues.filter((i) => i.code === 'screenshot-ok');
  if (shotOk.length) {
    items.push({
      id: 'screenshots-global',
      status: 'pass',
      message: `${shotOk.length} valid global screenshot(s)`,
      requirement: '1280×800 or 640×400 (global fallback)',
      path: path.resolve(cwd, config.screenshotsDir ?? './store/screenshots'),
    });
  } else {
    items.push({
      id: 'screenshots-global',
      status: shotErrors.length || shotIssues.some((i) => i.level === 'warn')
        ? 'fail'
        : 'missing',
      message:
        shotErrors[0]?.message ??
        shotIssues[0]?.message ??
        'Global screenshots missing',
      requirement: '1280×800 or 640×400 (global fallback)',
      path: path.resolve(cwd, config.screenshotsDir ?? './store/screenshots'),
    });
  }

  // Promo 440x280 (global only — not localizable)
  const promoDir = path.resolve(cwd, './store/promo');
  const promoPath = path.join(promoDir, 'small-tile-440x280.png');
  if (await pathExists(promoPath)) {
    const size = await readImageSize(promoPath);
    if (size && size.width === 440 && size.height === 280) {
      items.push({
        id: 'promo-tile',
        status: 'pass',
        message: 'Promo tile 440×280 present (global only)',
        path: promoPath,
        requirement: 'Optional 440×280 — not localizable',
      });
    } else {
      items.push({
        id: 'promo-tile',
        status: 'warn',
        message: `Promo tile exists but size is ${size?.width ?? '?'}x${size?.height ?? '?'} (need 440×280)`,
        path: promoPath,
        requirement: 'Optional 440×280 — not localizable',
      });
    }
  } else {
    items.push({
      id: 'promo-tile',
      status: 'warn',
      message: 'Promo tile missing (optional but recommended; global only)',
      path: promoPath,
      requirement: 'Optional 440×280 — not localizable',
    });
  }

  // Shared copy (privacy / permissions — typically not per-locale in dashboard the same way)
  for (const [id, key, label] of [
    ['privacy', 'privacyPolicyPath', 'Privacy policy'],
    ['permissions', 'permissionsPath', 'Permissions justification'],
  ] as const) {
    const rel =
      (config[key] as string | undefined) ??
      `./store/${id === 'privacy' ? 'privacy.md' : 'permissions.md'}`;
    const abs = path.resolve(cwd, rel);
    if (await pathExists(abs)) {
      const text = await readTextFile(abs);
      const stubby =
        /your-email@example.com|Replace this section|Generated by chrome-store-cli/i.test(
          text,
        );
      items.push({
        id: `copy-${id}`,
        status: stubby ? 'warn' : 'pass',
        message: stubby
          ? `${label} still looks like a template — customize before publish`
          : `${label} present`,
        path: abs,
        requirement: label,
      });
    } else {
      items.push({
        id: `copy-${id}`,
        status: 'missing',
        message: `${label} missing — run \`cws materials generate --copy\``,
        path: abs,
        requirement: label,
      });
    }
  }

  // Extension _locales vs configured listing locales
  const extLocales = await detectExtensionLocales(sourceDir);
  const configured = resolveConfiguredLocales(config);
  if (extLocales.length === 0) {
    items.push({
      id: 'extension-locales',
      status: 'warn',
      message:
        'No `_locales/*` in sourceDir — CWS dashboard language dropdown comes from packaged `_locales`',
      path: path.join(sourceDir, '_locales'),
      requirement: 'Add _locales/<code>/messages.json for each store language',
    });
  } else {
    const missingConfig = extLocales
      .map((l) => l.locale)
      .filter((l) => !configured.includes(l));
    const missingExt = configured.filter(
      (l) => !extLocales.some((e) => e.locale === l),
    );
    if (missingConfig.length || missingExt.length) {
      items.push({
        id: 'extension-locales',
        status: 'warn',
        message: [
          `_locales: [${extLocales.map((l) => l.locale).join(', ')}]`,
          missingConfig.length
            ? `missing listing config: ${missingConfig.join(', ')}`
            : null,
          missingExt.length
            ? `configured but not in _locales: ${missingExt.join(', ')}`
            : null,
          'Run `cws materials sync --write` to align',
        ]
          .filter(Boolean)
          .join(' — '),
        path: path.join(sourceDir, '_locales'),
        requirement: 'listing.locales should match extension _locales',
      });
    } else {
      items.push({
        id: 'extension-locales',
        status: 'pass',
        message: `Listing locales aligned with _locales (${extLocales.map((l) => l.locale).join(', ')})`,
        path: path.join(sourceDir, '_locales'),
      });
    }
  }

  // Per-locale listing materials (official CWS model)
  for (const locale of configured) {
    const localeItems = await checkListingLocale(config, locale, cwd);
    items.push(...localeItems);
  }

  // Legacy store/<locale>/description.md still counts as a warn tip if present without listing/
  for (const locale of configured) {
    if (locale === (config.defaultLocale ?? 'en')) continue;
    const legacy = path.resolve(cwd, 'store', locale, 'description.md');
    const listingDesc = path.resolve(
      cwd,
      resolveListingLocale(config, locale).descriptionPath,
    );
    if ((await pathExists(legacy)) && !(await pathExists(listingDesc))) {
      items.push({
        id: `legacy-locale-${locale}`,
        status: 'warn',
        message: `Found legacy store/${locale}/ — migrate with \`cws materials sync --scaffold\``,
        path: legacy,
        requirement: 'Prefer store/listing/<locale>/ (official multi-locale layout)',
      });
    }
  }

  const ok = !items.some((i) => i.status === 'fail' || i.status === 'missing');
  return { ok, items, requirements: MATERIAL_REQUIREMENTS };
}

export interface GenerateMaterialsOptions {
  icons?: boolean;
  screenshots?: boolean;
  promo?: boolean;
  copy?: boolean;
  /** Scaffold official per-locale listing dirs (description + screenshots + meta) */
  listing?: boolean;
  from?: string;
  locales?: string[];
  force?: boolean;
  ai?: boolean;
  updateManifest?: boolean;
}

export interface GenerateResult {
  created: string[];
  skipped: string[];
  updated: string[];
}

export async function generateMaterials(
  config: CwsConfig,
  options: GenerateMaterialsOptions = {},
  cwd = process.cwd(),
): Promise<GenerateResult> {
  const wantAll =
    !options.icons &&
    !options.screenshots &&
    !options.promo &&
    !options.copy &&
    !options.listing;
  const doIcons = wantAll || Boolean(options.icons);
  const doShots = wantAll || Boolean(options.screenshots);
  const doPromo = wantAll || Boolean(options.promo);
  const doCopy = wantAll || Boolean(options.copy);
  const doListing = wantAll || Boolean(options.listing);

  const created: string[] = [];
  const skipped: string[] = [];
  const updated: string[] = [];
  const sourceDir = path.resolve(cwd, config.sourceDir ?? './dist');

  if (doIcons) {
    const iconDir = path.join(sourceDir, 'icons');
    await ensureDir(iconDir);
    const sizes = [16, 32, 48, 128];
    let sourceImage;
    if (options.from) {
      const fromPath = path.resolve(cwd, options.from);
      const buf = await readFile(fromPath);
      sourceImage = decodePng(buf);
    }

    const iconMap: Record<string, string> = {};
    for (const size of sizes) {
      const rel = `icons/icon${size}.png`;
      const abs = path.join(sourceDir, rel);
      if ((await pathExists(abs)) && !options.force) {
        skipped.push(abs);
        iconMap[String(size)] = rel;
        continue;
      }
      const png = sourceImage
        ? encodePng(resizeNearest(sourceImage, size, size))
        : createSolidPng(size, size);
      await writeFile(abs, png);
      created.push(abs);
      iconMap[String(size)] = rel;
    }

    const iconsReadme = path.join(iconDir, 'README.md');
    if (!(await pathExists(iconsReadme)) || options.force) {
      await writeTextFile(
        iconsReadme,
        `# Extension icons

Chrome / Firefox / Edge manifest icons must be **square PNG** with a **transparent background** (RGBA).

Recommended sizes: **16, 32, 48, 128** (128 required for Chrome Web Store).

## Export with transparency

- Export from your design tool as **PNG-24 with alpha**, not a flat app-tile background.
- Leave transparent padding around the mark (especially for the 128×128 store icon).
- Regenerate from a master SVG/PNG:

\`\`\`bash
cws materials generate --icons --from ./brand.png --force
\`\`\`

Validate:

\`\`\`bash
cws materials check
\`\`\`

See also: \`docs/cws-review-checklist.md\` → Transparent icons.
`,
      );
      created.push(iconsReadme);
    }

    if (
      options.updateManifest !== false &&
      (await pathExists(path.join(sourceDir, 'manifest.json')))
    ) {
      const manifest = await readJsonFile<ManifestV3>(
        path.join(sourceDir, 'manifest.json'),
      );
      manifest.icons = { ...(manifest.icons ?? {}), ...iconMap };
      await writeJsonFile(path.join(sourceDir, 'manifest.json'), manifest);
      updated.push(path.join(sourceDir, 'manifest.json'));
    }
  }

  if (doShots) {
    const shotDir = path.resolve(
      cwd,
      config.screenshotsDir ?? './store/screenshots',
    );
    await ensureDir(shotDir);
    const targets = [
      { name: 'screenshot-1280x800.png', w: 1280, h: 800 },
      { name: 'screenshot-640x400.png', w: 640, h: 400 },
    ];
    for (const t of targets) {
      const abs = path.join(shotDir, t.name);
      if ((await pathExists(abs)) && !options.force) {
        skipped.push(abs);
        continue;
      }
      const img = createPlaceholderImage(t.w, t.h, {
        title: 'Screenshot placeholder',
      });
      await writeFile(abs, encodePng(img));
      created.push(abs);
    }
    const readme = path.join(shotDir, 'README.md');
    if (!(await pathExists(readme)) || options.force) {
      await writeTextFile(
        readme,
        `# Global screenshots (fallback)

Chrome Web Store accepts:

- **1280×800**
- **640×400**

These are **global** assets. For per-language screenshots use:

\`\`\`
store/listing/<locale>/screenshots/
\`\`\`

or \`cws materials generate --listing --locales en,zh_CN\`.
`,
      );
      created.push(readme);
    }
  }

  if (doPromo) {
    const promoDir = path.resolve(cwd, './store/promo');
    await ensureDir(promoDir);
    const abs = path.join(promoDir, 'small-tile-440x280.png');
    if ((await pathExists(abs)) && !options.force) {
      skipped.push(abs);
    } else {
      await writeFile(
        abs,
        encodePng(createPlaceholderImage(440, 280, { tint: [16, 185, 129] })),
      );
      created.push(abs);
    }
  }

  if (doCopy) {
    const results = await prepareTemplates(
      config,
      ['privacy', 'permissions'],
      {
        force: options.force,
        locales: ['en'],
        ai: options.ai,
      },
    );
    for (const r of results) {
      if (r.skipped) skipped.push(r.path);
      else created.push(r.path);
    }
  }

  if (doListing) {
    const locales =
      options.locales && options.locales.length > 0
        ? options.locales
        : resolveConfiguredLocales(config);
    const extLocales = await detectExtensionLocales(sourceDir);
    const globalShots = path.resolve(
      cwd,
      config.screenshotsDir ?? './store/screenshots',
    );
    for (const locale of locales) {
      const seed = extLocales.find((l) => l.locale === locale);
      const result = await scaffoldListingLocale(
        config,
        locale,
        {
          force: options.force,
          seedFromExtension: seed,
          copyScreenshotsFrom: (await pathExists(globalShots))
            ? globalShots
            : undefined,
        },
        cwd,
      );
      created.push(...result.created);
      skipped.push(...result.skipped);
    }
  }

  return { created, skipped, updated };
}

export interface TranslateOptions {
  locales: string[];
  force?: boolean;
  ai?: boolean;
  /** Also scaffold localized screenshot placeholders */
  screenshots?: boolean;
}

/**
 * Create per-locale listing materials under store/listing/<locale>/
 * (official CWS multi-language listing: description + meta + optional screenshots).
 */
export async function translateMaterials(
  config: CwsConfig,
  options: TranslateOptions,
  cwd = process.cwd(),
): Promise<GenerateResult> {
  const created: string[] = [];
  const skipped: string[] = [];
  const updated: string[] = [];

  const defaultLocale = config.defaultLocale ?? 'en';
  const sourceListing = resolveListingLocale(config, defaultLocale);
  const sourceDescAbs = path.resolve(cwd, sourceListing.descriptionPath);
  // Back-compat: top-level description.md
  const legacyDesc = path.resolve(
    cwd,
    config.descriptionPath ?? './store/description.md',
  );
  const baseDescAbs = (await pathExists(sourceDescAbs))
    ? sourceDescAbs
    : legacyDesc;

  for (const locale of options.locales) {
    const resolved = resolveListingLocale(config, locale);
    const outDesc = path.resolve(cwd, resolved.descriptionPath);
    const outMeta = path.resolve(cwd, resolved.metaPath);

    if (!(await pathExists(baseDescAbs))) {
      skipped.push(`${outDesc} (missing source ${baseDescAbs})`);
    } else if ((await pathExists(outDesc)) && !options.force) {
      skipped.push(outDesc);
    } else {
      const sourceText = await readTextFile(baseDescAbs);
      let text: string;
      if (options.ai && config.ai?.enabled) {
        text = await translateWithAi(config, sourceText, locale, 'description.md');
      } else {
        text =
          `# [${locale}] listing description\n\n` +
          `> Translate into **${locale}** for Chrome Web Store → Store listing → language \`${locale}\`.\n\n` +
          `---\n\n${sourceText}\n`;
      }
      await writeTextFile(outDesc, text);
      created.push(outDesc);
    }

    // meta.json
    if ((await pathExists(outMeta)) && !options.force) {
      skipped.push(outMeta);
    } else {
      let name = `Extension (${locale})`;
      let shortDescription = '';
      const sourceMetaAbs = path.resolve(cwd, sourceListing.metaPath);
      if (await pathExists(sourceMetaAbs)) {
        const srcMeta = await readJsonFile<{
          name?: string;
          shortDescription?: string;
        }>(sourceMetaAbs);
        name = srcMeta.name ? `${srcMeta.name}` : name;
        shortDescription = srcMeta.shortDescription ?? '';
      }
      if (options.ai && config.ai?.enabled && shortDescription) {
        shortDescription = (
          await translateWithAi(
            config,
            shortDescription,
            locale,
            'shortDescription',
          )
        )
          .replace(/^#.*\n+/g, '')
          .trim()
          .slice(0, 132);
      } else if (shortDescription) {
        shortDescription = `[${locale}] ${shortDescription}`.slice(0, 132);
      }
      await writeJsonFile(outMeta, {
        name: `[${locale}] ${name}`.slice(0, 75),
        shortDescription,
        descriptionPath: resolved.descriptionPath,
        screenshotsDir: resolved.screenshotsDir,
        promoVideoUrl: '',
      });
      created.push(outMeta);
    }

    if (options.screenshots !== false) {
      const result = await scaffoldListingLocale(
        config,
        locale,
        { force: options.force },
        cwd,
      );
      // scaffold also writes description/meta — de-dupe by only counting screenshot-ish creates
      for (const f of result.created) {
        if (f.includes(`${path.sep}screenshots${path.sep}`) || f.endsWith('README.md')) {
          if (!created.includes(f)) created.push(f);
        }
      }
      for (const f of result.skipped) {
        if (!skipped.includes(f) && !created.includes(f)) skipped.push(f);
      }
    }
  }

  return { created, skipped, updated };
}

export { syncListingLocales };

async function translateWithAi(
  config: CwsConfig,
  content: string,
  locale: string,
  kind: string,
): Promise<string> {
  const apiKeyEnv = config.ai?.apiKeyEnv ?? 'OPENAI_API_KEY';
  const apiKey = process.env[apiKeyEnv];
  if (!apiKey) {
    return `# [${locale}] translation stub\n\n> AI skipped (missing ${apiKeyEnv})\n\n---\n\n${content}\n`;
  }
  const baseUrl = (config.ai?.baseUrl ?? 'https://api.openai.com/v1').replace(
    /\/$/,
    '',
  );
  const model = config.ai?.model ?? 'gpt-4o-mini';
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content:
              'You translate Chrome Web Store listing documents. Keep markdown. Do not invent data practices. Keep feature claims consistent across languages.',
          },
          {
            role: 'user',
            content: `Translate this ${kind} into locale=${locale}. Return markdown only.\n\n${content}`,
          },
        ],
      }),
    });
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content?.trim();
    if (!res.ok || !text) {
      return `# [${locale}] translation stub\n\n> AI failed\n\n---\n\n${content}\n`;
    }
    return `${text}\n\n---\n_AI-assisted translation — review before publishing._\n`;
  } catch (err) {
    return `# [${locale}] translation stub\n\n> AI error: ${err instanceof Error ? err.message : String(err)}\n\n---\n\n${content}\n`;
  }
}

export async function materialsIssuesAsAssets(
  config: CwsConfig,
): Promise<AssetIssue[]> {
  return validateStoreAssets(config);
}
