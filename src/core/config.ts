import path from 'node:path';
import { cosmiconfig } from 'cosmiconfig';
import type { CwsConfig, ExtensionProfile } from '../types.js';
import { pathExists, readJsonFile, writeJsonFile } from '../utils/fs.js';

export const CONFIG_FILENAME = 'cws.config.json';

const explorer = cosmiconfig('cws', {
  searchPlaces: [
    'cws.config.json',
    'cws.config.js',
    'cws.config.cjs',
    'cws.config.mjs',
    'package.json',
  ],
  packageProp: 'cws',
});

const ENV_MAP: Record<string, string> = {
  CWS_EXTENSION_ID: 'extensionId',
  CWS_PUBLISHER_ID: 'publisherId',
  CWS_CLIENT_ID: 'clientId',
  CWS_CLIENT_SECRET: 'clientSecret',
  CWS_REFRESH_TOKEN: 'refreshToken',
  CWS_SOURCE_DIR: 'sourceDir',
  CWS_ZIP_NAME: 'zipName',
  CWS_ENV: 'env',
  CWS_EXTENSION: 'defaultExtension',
  CWS_FIREFOX_ADDON_ID: 'firefox.addonId',
  CWS_FIREFOX_API_KEY: 'firefox.apiKey',
  CWS_FIREFOX_API_SECRET: 'firefox.apiSecret',
  CWS_EDGE_PRODUCT_ID: 'edge.productId',
  CWS_EDGE_CLIENT_ID: 'edge.clientId',
  CWS_EDGE_CLIENT_SECRET: 'edge.clientSecret',
  CWS_EDGE_ACCESS_TOKEN_URL: 'edge.accessTokenUrl',
  CWS_EDGE_TENANT_ID: 'edge.tenantId',
};

export const DEFAULT_CONFIG: Required<
  Pick<
    CwsConfig,
    | 'sourceDir'
    | 'zipName'
    | 'privacyPolicyPath'
    | 'descriptionPath'
    | 'permissionsPath'
    | 'exclude'
    | 'changelogPath'
    | 'locales'
    | 'defaultLocale'
    | 'screenshotsDir'
  >
> = {
  sourceDir: './dist',
  zipName: 'extension.zip',
  privacyPolicyPath: './store/privacy.md',
  descriptionPath: './store/description.md',
  permissionsPath: './store/permissions.md',
  changelogPath: './CHANGELOG.md',
  screenshotsDir: './store/screenshots',
  locales: ['en'],
  defaultLocale: 'en',
  exclude: [
    '**/.git/**',
    '**/.DS_Store',
    '**/node_modules/**',
    '**/*.map',
    '**/Thumbs.db',
    '**/.env',
    '**/.env.*',
    '**/cws.config.json',
    '**/package.json',
    '**/package-lock.json',
    '**/tsconfig.json',
    '**/README.md',
    '**/tests/**',
    '**/__tests__/**',
    '**/*.test.js',
    '**/*.test.ts',
    '**/*.spec.js',
    '**/*.spec.ts',
  ],
};

export interface LoadConfigOptions {
  cwd?: string;
  env?: string;
  extension?: string;
}

function setPath(target: Record<string, unknown>, dotted: string, value: string): void {
  const parts = dotted.split('.');
  let cur: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]!;
    if (!cur[key] || typeof cur[key] !== 'object') cur[key] = {};
    cur = cur[key] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]!] = value;
}

function configFromEnv(): Partial<CwsConfig> {
  const result: Record<string, unknown> = {};
  for (const [envKey, configKey] of Object.entries(ENV_MAP)) {
    const value = process.env[envKey];
    if (value) setPath(result, configKey, value);
  }
  return result as Partial<CwsConfig>;
}

function deepMerge<T extends Record<string, unknown>>(base: T, overlay: Partial<T>): T {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(overlay)) {
    if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      typeof out[key] === 'object' &&
      out[key] !== null &&
      !Array.isArray(out[key])
    ) {
      out[key] = deepMerge(
        out[key] as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else if (value !== undefined) {
      out[key] = value;
    }
  }
  return out as T;
}

function applyExtensionProfile(config: CwsConfig, extensionName?: string): CwsConfig {
  if (!config.extensions || Object.keys(config.extensions).length === 0) {
    return config;
  }
  const key = extensionName || config.defaultExtension || Object.keys(config.extensions)[0];
  if (!key || !config.extensions[key]) {
    throw new Error(
      `Unknown extension "${extensionName ?? key}". Available: ${Object.keys(config.extensions).join(', ')}`,
    );
  }
  const profile = config.extensions[key];
  const merged = deepMerge(config as Record<string, unknown>, profile as Record<string, unknown>) as CwsConfig;
  // Flatten nested chrome block onto top-level for compatibility
  if (profile.chrome) {
    Object.assign(merged, profile.chrome);
  }
  merged.defaultExtension = key;
  return merged;
}

function applyEnvironment(config: CwsConfig, envName?: string): CwsConfig {
  const env = envName || config.env || process.env.CWS_ENV;
  if (!env || !config.environments?.[env]) {
    return { ...config, env: env || config.env };
  }
  const overlay = config.environments[env];
  return deepMerge(config as Record<string, unknown>, overlay as Record<string, unknown>) as CwsConfig;
}

export async function loadConfig(
  options: LoadConfigOptions | string = {},
): Promise<{ config: CwsConfig; filepath?: string; extension?: string; env?: string }> {
  // Back-compat: loadConfig(cwd)
  const opts: LoadConfigOptions =
    typeof options === 'string' ? { cwd: options } : options;
  const cwd = opts.cwd ?? process.cwd();

  const found = await explorer.search(cwd);
  const fileConfig = (found?.config ?? {}) as CwsConfig;
  const envConfig = configFromEnv();

  let config: CwsConfig = {
    ...DEFAULT_CONFIG,
    ...fileConfig,
  };
  config = deepMerge(config as Record<string, unknown>, envConfig as Record<string, unknown>) as CwsConfig;
  config = applyEnvironment(config, opts.env);
  const beforeExt = config;
  config = applyExtensionProfile(config, opts.extension ?? envConfig.defaultExtension);

  // Security tip flag for doctor — not persisted
  return {
    config,
    filepath: found?.filepath,
    extension: config.defaultExtension ?? opts.extension,
    env: config.env ?? opts.env ?? beforeExt.env,
  };
}

export async function saveConfig(
  config: CwsConfig,
  cwd = process.cwd(),
): Promise<string> {
  const filepath = path.join(cwd, CONFIG_FILENAME);
  // Strip runtime-only defaults noise carefully — persist user object as provided
  await writeJsonFile(filepath, config);
  return filepath;
}

/** Read raw cws.config.json (no defaults/env merge). Used by materials sync --write. */
export async function loadConfigFileRaw(
  filepath?: string,
  cwd = process.cwd(),
): Promise<CwsConfig | null> {
  const target = filepath ?? path.join(cwd, CONFIG_FILENAME);
  if (!(await pathExists(target))) return null;
  return readJsonFile<CwsConfig>(target);
}

export async function configExists(cwd = process.cwd()): Promise<boolean> {
  return pathExists(path.join(cwd, CONFIG_FILENAME));
}

export function requireCredentials(config: CwsConfig): {
  extensionId: string;
  publisherId: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
} {
  const missing: string[] = [];
  if (!config.extensionId) missing.push('extensionId / CWS_EXTENSION_ID');
  if (!config.publisherId) missing.push('publisherId / CWS_PUBLISHER_ID');
  if (!config.clientId) missing.push('clientId / CWS_CLIENT_ID');
  if (!config.clientSecret) missing.push('clientSecret / CWS_CLIENT_SECRET');
  if (!config.refreshToken) missing.push('refreshToken / CWS_REFRESH_TOKEN');

  if (missing.length > 0) {
    throw new Error(
      `Missing Chrome credentials: ${missing.join(', ')}\n` +
        'Run `cws init` or set environment variables. See docs/credentials.md',
    );
  }

  return {
    extensionId: config.extensionId!,
    publisherId: config.publisherId!,
    clientId: config.clientId!,
    clientSecret: config.clientSecret!,
    refreshToken: config.refreshToken!,
  };
}

export function requireFirefoxCredentials(config: CwsConfig): {
  addonId: string;
  apiKey: string;
  apiSecret: string;
  channel: 'listed' | 'unlisted';
  baseUrl: string;
} {
  const fx = config.firefox ?? {};
  const addonId = fx.addonId;
  const apiKey = fx.apiKey;
  const apiSecret = fx.apiSecret;
  const missing: string[] = [];
  if (!addonId) missing.push('firefox.addonId / CWS_FIREFOX_ADDON_ID');
  if (!apiKey) missing.push('firefox.apiKey / CWS_FIREFOX_API_KEY');
  if (!apiSecret) missing.push('firefox.apiSecret / CWS_FIREFOX_API_SECRET');
  if (missing.length) {
    throw new Error(`Missing Firefox credentials: ${missing.join(', ')}`);
  }
  return {
    addonId: addonId!,
    apiKey: apiKey!,
    apiSecret: apiSecret!,
    channel: fx.channel ?? 'listed',
    baseUrl: fx.baseUrl ?? 'https://addons.mozilla.org/api/v5',
  };
}

export function requireEdgeCredentials(config: CwsConfig): {
  productId: string;
  clientId: string;
  clientSecret: string;
  accessTokenUrl: string;
  apiBaseUrl: string;
} {
  const edge = config.edge ?? {};
  const productId = edge.productId;
  const clientId = edge.clientId;
  const clientSecret = edge.clientSecret;
  const tenantId = edge.tenantId;
  const accessTokenUrl =
    edge.accessTokenUrl ||
    (tenantId
      ? `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`
      : undefined);
  const missing: string[] = [];
  if (!productId) missing.push('edge.productId / CWS_EDGE_PRODUCT_ID');
  if (!clientId) missing.push('edge.clientId / CWS_EDGE_CLIENT_ID');
  if (!clientSecret) missing.push('edge.clientSecret / CWS_EDGE_CLIENT_SECRET');
  if (!accessTokenUrl) {
    missing.push('edge.accessTokenUrl or edge.tenantId');
  }
  if (missing.length) {
    throw new Error(`Missing Edge credentials: ${missing.join(', ')}`);
  }
  return {
    productId: productId!,
    clientId: clientId!,
    clientSecret: clientSecret!,
    accessTokenUrl: accessTokenUrl!,
    apiBaseUrl:
      edge.apiBaseUrl ?? 'https://api.addons.microsoftedge.microsoft.com',
  };
}

export function listExtensions(config: CwsConfig): string[] {
  return config.extensions ? Object.keys(config.extensions) : [];
}

export function getConfigValue(
  config: CwsConfig,
  key: string,
): unknown {
  if (key.includes('.')) {
    const parts = key.split('.');
    let cur: unknown = config;
    for (const p of parts) {
      if (cur && typeof cur === 'object' && p in (cur as object)) {
        cur = (cur as Record<string, unknown>)[p];
      } else {
        return undefined;
      }
    }
    return cur;
  }
  return config[key as keyof CwsConfig];
}

export async function setConfigValue(
  key: string,
  value: string,
  cwd = process.cwd(),
): Promise<string> {
  const { config } = await loadConfig({ cwd });
  // Load raw file without overlays for persistence
  const found = await explorer.search(cwd);
  const raw = { ...((found?.config ?? {}) as CwsConfig) } as Record<string, unknown>;
  setPath(raw, key, value);
  // Preserve known nested objects from previous merged save attempts
  void config;
  return saveConfig(raw as CwsConfig, cwd);
}

export function flattenExtensionForInit(): CwsConfig {
  return {
    extensionId: '',
    publisherId: '',
    clientId: '',
    clientSecret: '',
    refreshToken: '',
    sourceDir: DEFAULT_CONFIG.sourceDir,
    zipName: DEFAULT_CONFIG.zipName,
    privacyPolicyPath: DEFAULT_CONFIG.privacyPolicyPath,
    descriptionPath: DEFAULT_CONFIG.descriptionPath,
    permissionsPath: DEFAULT_CONFIG.permissionsPath,
    changelogPath: DEFAULT_CONFIG.changelogPath,
    screenshotsDir: DEFAULT_CONFIG.screenshotsDir,
    privacyPolicyUrl: '',
    buildScript: '',
    env: 'prod',
    environments: {
      // Only override deltas — keep shared sourceDir at top-level
      dev: { zipName: 'extension-dev.zip' },
      prod: { zipName: 'extension.zip' },
    },
    firefox: {
      addonId: '',
      apiKey: '',
      apiSecret: '',
      channel: 'listed',
    },
    edge: {
      productId: '',
      clientId: '',
      clientSecret: '',
      tenantId: '',
    },
    locales: ['en'],
    plugins: [],
  };
}

export type { ExtensionProfile };
