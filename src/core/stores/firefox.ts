import { createReadStream } from 'node:fs';
import { createHmac } from 'node:crypto';
import { Blob } from 'node:buffer';
import type { CwsConfig } from '../../types.js';
import { requireFirefoxCredentials } from '../config.js';
import { pathExists } from '../../utils/fs.js';

/** Minimal JWT (HS256) for Mozilla AMO API keys */
export function createAmoJwt(apiKey: string, apiSecret: string, ttlSec = 60): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: apiKey,
    jti: `${now}-${Math.random().toString(36).slice(2)}`,
    iat: now,
    exp: now + ttlSec,
  };
  const enc = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  const data = `${enc(header)}.${enc(payload)}`;
  const sig = createHmac('sha256', apiSecret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export interface FirefoxUploadOptions {
  zipPath: string;
  dryRun?: boolean;
  channel?: 'listed' | 'unlisted';
}

export async function uploadFirefoxAddon(
  config: CwsConfig,
  options: FirefoxUploadOptions,
): Promise<unknown> {
  const creds = requireFirefoxCredentials(config);
  if (!(await pathExists(options.zipPath))) {
    throw new Error(`Zip file not found: ${options.zipPath}`);
  }

  const channel = options.channel ?? creds.channel;
  const url = `${creds.baseUrl}/addons/${encodeURIComponent(creds.addonId)}/versions/`;

  if (options.dryRun) {
    return {
      dryRun: true,
      method: 'POST',
      url,
      channel,
      zipPath: options.zipPath,
      note: 'JWT auth would be used against Mozilla Add-ons API v5',
    };
  }

  const token = createAmoJwt(creds.apiKey, creds.apiSecret);
  const bytes = await import('node:fs/promises').then((fs) =>
    fs.readFile(options.zipPath),
  );
  const form = new FormData();
  form.append(
    'upload',
    new Blob([new Uint8Array(bytes)]),
    'extension.zip',
  );
  form.append('channel', channel);

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `JWT ${token}`,
    },
    body: form,
  });

  const text = await res.text();
  let json: unknown = text;
  try {
    json = JSON.parse(text);
  } catch {
    /* keep text */
  }
  if (!res.ok) {
    throw new Error(
      `Firefox upload failed (${res.status}): ${typeof json === 'string' ? json : JSON.stringify(json)}`,
    );
  }
  return json;
}

export async function publishFirefoxAddon(
  config: CwsConfig,
  options: { dryRun?: boolean; versionId?: string } = {},
): Promise<unknown> {
  const creds = requireFirefoxCredentials(config);
  // AMO typically auto-submits listed uploads for review; publish is often a no-op / status check.
  const url = `${creds.baseUrl}/addons/addon/${encodeURIComponent(creds.addonId)}/`;

  if (options.dryRun) {
    return {
      dryRun: true,
      method: 'GET',
      url,
      note: 'Listed uploads are submitted for review on upload; this checks addon status.',
      versionId: options.versionId,
    };
  }

  const token = createAmoJwt(creds.apiKey, creds.apiSecret);
  const res = await fetch(url, {
    headers: { Authorization: `JWT ${token}` },
  });
  const json = await res.json().catch(async () => ({ raw: await res.text() }));
  if (!res.ok) {
    throw new Error(`Firefox publish/status failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

export async function getFirefoxStatus(config: CwsConfig): Promise<unknown> {
  return publishFirefoxAddon(config, { dryRun: false });
}

// silence unused import in some bundlers
void createReadStream;
