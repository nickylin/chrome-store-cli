import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CwsConfig, ManifestV3 } from '../../types.js';
import {
  copyFile,
  pathExists,
  readTextFile,
  writeTextFile,
} from '../../utils/fs.js';
import { loadManifest } from '../../utils/manifest.js';
import {
  analyzePermissions,
  formatPermissionsMarkdown,
} from '../permissions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function resolveTemplateFile(
  name: string,
  templatesDir?: string,
): Promise<string> {
  const roots = [
    ...(templatesDir ? [path.resolve(process.cwd(), templatesDir)] : []),
    path.resolve(__dirname, '../../templates'),
    path.resolve(__dirname, '../../../templates'),
    path.resolve(process.cwd(), 'templates'),
  ];
  for (const root of roots) {
    const candidate = path.join(root, name);
    if (await pathExists(candidate)) return candidate;
  }
  throw new Error(`Template not found: ${name}`);
}

function render(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? '');
}

export type PrepareTarget = 'privacy' | 'description' | 'permissions';

export interface PrepareResult {
  target: PrepareTarget;
  path: string;
  locale?: string;
  created: boolean;
  skipped: boolean;
}

export async function prepareTemplates(
  config: CwsConfig,
  targets: PrepareTarget[],
  options: { force?: boolean; locales?: string[]; ai?: boolean } = {},
): Promise<PrepareResult[]> {
  let manifest: ManifestV3 | null = null;
  try {
    const sourceDir = path.resolve(process.cwd(), config.sourceDir ?? './dist');
    if (await pathExists(path.join(sourceDir, 'manifest.json'))) {
      manifest = await loadManifest(sourceDir);
    }
  } catch {
    manifest = null;
  }

  const permissionMd = manifest
    ? formatPermissionsMarkdown(analyzePermissions(manifest))
    : '_No manifest found — fill permissions manually._\n';

  const vars: Record<string, string> = {
    EXTENSION_NAME: manifest?.name ?? 'My Extension',
    EXTENSION_VERSION: manifest?.version ?? '0.1.0',
    YEAR: String(new Date().getFullYear()),
    PERMISSION_NOTES: permissionMd,
  };

  if (options.ai && config.ai?.enabled) {
    vars.AI_NOTE =
      'AI-assisted draft — review carefully before publishing.';
  }

  const locales =
    options.locales && options.locales.length > 0
      ? options.locales
      : config.locales && config.locales.length > 0
        ? config.locales
        : ['en'];

  const mapping: Record<
    PrepareTarget,
    { template: string; outKey: keyof CwsConfig; defaultName: string }
  > = {
    privacy: {
      template: 'privacy.md',
      outKey: 'privacyPolicyPath',
      defaultName: 'privacy.md',
    },
    description: {
      template: 'description.md',
      outKey: 'descriptionPath',
      defaultName: 'description.md',
    },
    permissions: {
      template: 'permissions.md',
      outKey: 'permissionsPath',
      defaultName: 'permissions.md',
    },
  };

  const results: PrepareResult[] = [];

  for (const locale of locales) {
    for (const target of targets) {
      const { template, outKey, defaultName } = mapping[target];
      // Prefer locale-specific template: description.zh_CN.md
      const localeTemplate = template.replace(/\.md$/, `.${locale}.md`);
      let templatePath: string;
      try {
        templatePath = await resolveTemplateFile(
          localeTemplate,
          config.templatesDir,
        );
      } catch {
        templatePath = await resolveTemplateFile(template, config.templatesDir);
      }

      const baseOut =
        (config[outKey] as string | undefined) ?? `./store/${defaultName}`;
      const outPath =
        locales.length === 1 && locale === 'en'
          ? path.resolve(process.cwd(), baseOut)
          : path.resolve(
              process.cwd(),
              path.dirname(baseOut),
              locale,
              path.basename(baseOut),
            );

      const exists = await pathExists(outPath);
      if (exists && !options.force) {
        results.push({
          target,
          path: outPath,
          locale,
          created: false,
          skipped: true,
        });
        continue;
      }

      const raw = await readTextFile(templatePath);
      let content = render(raw, { ...vars, LOCALE: locale });
      if (options.ai) {
        content = await maybeAiEnhance(config, target, content, locale);
      }
      await writeTextFile(outPath, content);
      results.push({
        target,
        path: outPath,
        locale,
        created: true,
        skipped: false,
      });
    }
  }

  return results;
}

async function maybeAiEnhance(
  config: CwsConfig,
  target: PrepareTarget,
  content: string,
  locale: string,
): Promise<string> {
  if (!config.ai?.enabled) {
    return `${content}\n\n<!-- AI assist requested but ai.enabled is false in config -->\n`;
  }
  const apiKeyEnv = config.ai.apiKeyEnv ?? 'OPENAI_API_KEY';
  const apiKey = process.env[apiKeyEnv];
  if (!apiKey) {
    return `${content}\n\n<!-- AI assist skipped: missing ${apiKeyEnv} -->\n`;
  }

  const baseUrl = (config.ai.baseUrl ?? 'https://api.openai.com/v1').replace(
    /\/$/,
    '',
  );
  const model = config.ai.model ?? 'gpt-4o-mini';
  const prompt = `Improve this Chrome Web Store ${target} draft for locale=${locale}. Keep markdown. Be accurate and policy-safe. Do not invent data collection.\n\n${content}`;

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content:
              'You help extension developers write accurate store listing documents.',
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.4,
      }),
    });
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: unknown;
    };
    const text = json.choices?.[0]?.message?.content;
    if (!res.ok || !text) {
      return `${content}\n\n<!-- AI assist failed: ${JSON.stringify(json.error ?? json)} -->\n`;
    }
    return `${text.trim()}\n\n---\n_AI-assisted draft — review before publishing._\n`;
  } catch (err) {
    return `${content}\n\n<!-- AI assist error: ${err instanceof Error ? err.message : String(err)} -->\n`;
  }
}

export async function copyDefaultConfigTemplate(dest: string): Promise<void> {
  const templatePath = await resolveTemplateFile('cws.config.json');
  await copyFile(templatePath, dest);
}
