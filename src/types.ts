export interface StoreCredentialsChrome {
  extensionId?: string;
  publisherId?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
}

export interface StoreCredentialsFirefox {
  /** AMO addon GUID or slug */
  addonId?: string;
  apiKey?: string;
  apiSecret?: string;
  /** Optional: channel listed|unlisted */
  channel?: 'listed' | 'unlisted';
  baseUrl?: string;
}

export interface StoreCredentialsEdge {
  productId?: string;
  clientId?: string;
  clientSecret?: string;
  accessTokenUrl?: string;
  tenantId?: string;
  apiBaseUrl?: string;
}

export interface ExtensionProfile {
  name?: string;
  sourceDir?: string;
  zipName?: string;
  privacyPolicyPath?: string;
  descriptionPath?: string;
  permissionsPath?: string;
  exclude?: string[];
  chrome?: StoreCredentialsChrome;
  firefox?: StoreCredentialsFirefox;
  edge?: StoreCredentialsEdge;
  /** Inherit top-level chrome credentials when chrome block omitted */
  extensionId?: string;
  publisherId?: string;
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
}

/**
 * Per-locale Chrome Web Store listing materials.
 * Mirrors dashboard capability: localized detailed description, screenshots, promo video.
 * (Small promo tile / marquee are global-only per Chrome docs.)
 */
export interface ListingLocaleConfig {
  /** Localized store title (dashboard). Often mirrors __MSG_extName__ / messages.json */
  name?: string;
  /** Localized short description (≤132 chars) */
  shortDescription?: string;
  /** Path to detailed description markdown for this locale */
  descriptionPath?: string;
  /** Per-locale screenshots directory (1280×800 or 640×400) */
  screenshotsDir?: string;
  /** Localized YouTube promo video URL */
  promoVideoUrl?: string;
}

export interface CwsConfig extends ExtensionProfile {
  /** Active environment name */
  env?: string;
  /** Named environment overlays */
  environments?: Record<string, Partial<CwsConfig>>;
  /** Monorepo: named extension profiles */
  extensions?: Record<string, ExtensionProfile>;
  /** Default extension key when using extensions map */
  defaultExtension?: string;
  /** Custom template directory */
  templatesDir?: string;
  /**
   * Store listing locales to maintain (e.g. en, zh_CN, ja).
   * Should align with extension `_locales/<code>` folders for dashboard dropdowns.
   */
  locales?: string[];
  /** Default / primary listing locale (global fallback) */
  defaultLocale?: string;
  /**
   * Per-locale listing materials (official CWS multi-language listing model).
   * Keys are locale codes such as en, zh_CN, ja.
   */
  listing?: Record<string, ListingLocaleConfig>;
  /** Plugin module paths or package names */
  plugins?: string[];
  /** AI helper endpoint (optional, Phase 3) */
  ai?: {
    enabled?: boolean;
    provider?: 'openai' | 'compatible';
    apiKeyEnv?: string;
    baseUrl?: string;
    model?: string;
  };
  /** Changelog path for version helpers */
  changelogPath?: string;
  /**
   * Global (non-localized) screenshots directory — used as fallback when a
   * locale has no localized screenshots (matches CWS asset precedence).
   */
  screenshotsDir?: string;
  /** Public privacy policy URL (optional HEAD check in preflight) */
  privacyPolicyUrl?: string;
  /** Shell command used by `cws release` (default: npm run build if present) */
  buildScript?: string;
}

export type PublishType = 'DEFAULT_PUBLISH' | 'TRUSTED_TESTERS' | 'STAGED_PUBLISH';

export type StoreName = 'chrome' | 'firefox' | 'edge';

export interface ChecklistItem {
  id: string;
  category: string;
  title: string;
  description: string;
  check?: 'config' | 'file' | 'manifest' | 'screenshots' | 'manual';
  path?: string;
  configKey?: keyof CwsConfig;
  manifestKey?: string;
  required: boolean;
  docsUrl?: string;
}

export interface ChecklistResult {
  item: ChecklistItem;
  status: 'pass' | 'fail' | 'warn' | 'manual';
  message?: string;
}

export interface ManifestV3 {
  manifest_version: number;
  name?: string;
  version?: string;
  description?: string;
  permissions?: string[];
  host_permissions?: string[];
  optional_permissions?: string[];
  browser_specific_settings?: {
    gecko?: { id?: string; strict_min_version?: string };
  };
  icons?: Record<string, string>;
  action?: { default_popup?: string; default_icon?: Record<string, string> };
  background?: { service_worker?: string; scripts?: string[] };
  content_scripts?: Array<{ js?: string[]; matches?: string[] }>;
  [key: string]: unknown;
}

export interface PackResult {
  zipPath: string;
  sizeBytes: number;
  fileCount: number;
  manifest: ManifestV3;
}

export interface DoctorIssue {
  level: 'error' | 'warn' | 'info';
  code: string;
  message: string;
  hint?: string;
}

export interface PermissionAnalysis {
  permission: string;
  risk: 'low' | 'medium' | 'high';
  category: string;
  recommendedJustification: string;
  notes?: string;
}

export interface RejectHelpEntry {
  id: string;
  title: string;
  symptoms: string[];
  causes: string[];
  fixes: string[];
  docsUrl?: string;
  tags: string[];
}

export interface PluginModule {
  name: string;
  version?: string;
  register: (api: PluginApi) => void | Promise<void>;
}

export interface PluginApi {
  program: import('commander').Command;
  logger: typeof import('./utils/logger.js').logger;
  loadConfig: typeof import('./core/config.js').loadConfig;
}

export interface MultiPublishResult {
  store: StoreName;
  ok: boolean;
  message: string;
  detail?: unknown;
}
