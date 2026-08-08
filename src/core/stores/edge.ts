import { readFile } from 'node:fs/promises';
import type { CwsConfig } from '../../types.js';
import { requireEdgeCredentials } from '../config.js';
import { pathExists } from '../../utils/fs.js';

async function fetchEdgeAccessToken(config: CwsConfig): Promise<string> {
  const creds = requireEdgeCredentials(config);
  const body = new URLSearchParams({
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    grant_type: 'client_credentials',
    scope: 'https://api.addons.microsoftedge.microsoft.com/.default',
  });

  const res = await fetch(creds.accessTokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = (await res.json()) as { access_token?: string; error?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(
      `Edge token request failed (${res.status}): ${JSON.stringify(json)}`,
    );
  }
  return json.access_token;
}

export async function uploadEdgeAddon(
  config: CwsConfig,
  options: { zipPath: string; dryRun?: boolean },
): Promise<unknown> {
  const creds = requireEdgeCredentials(config);
  if (!(await pathExists(options.zipPath))) {
    throw new Error(`Zip file not found: ${options.zipPath}`);
  }

  const url = `${creds.apiBaseUrl}/v1/products/${creds.productId}/submissions/draft/package`;

  if (options.dryRun) {
    return {
      dryRun: true,
      method: 'POST',
      url,
      zipPath: options.zipPath,
      note: 'Would upload package to Microsoft Edge Add-ons API',
    };
  }

  const token = await fetchEdgeAccessToken(config);
  const bytes = await readFile(options.zipPath);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/zip',
    },
    body: bytes,
  });
  const text = await res.text();
  let json: unknown = text;
  try {
    json = JSON.parse(text);
  } catch {
    /* keep */
  }
  if (!res.ok) {
    throw new Error(
      `Edge upload failed (${res.status}): ${typeof json === 'string' ? json : JSON.stringify(json)}`,
    );
  }
  return json;
}

export async function publishEdgeAddon(
  config: CwsConfig,
  options: { dryRun?: boolean; notes?: string } = {},
): Promise<unknown> {
  const creds = requireEdgeCredentials(config);
  const url = `${creds.apiBaseUrl}/v1/products/${creds.productId}/submissions`;

  if (options.dryRun) {
    return {
      dryRun: true,
      method: 'POST',
      url,
      notes: options.notes,
      note: 'Would submit Edge draft package for publishing',
    };
  }

  const token = await fetchEdgeAccessToken(config);
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ notes: options.notes ?? '' }),
  });
  const json = await res.json().catch(async () => ({ raw: await res.text() }));
  if (!res.ok) {
    throw new Error(`Edge publish failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

export async function getEdgeStatus(config: CwsConfig): Promise<unknown> {
  const creds = requireEdgeCredentials(config);
  const token = await fetchEdgeAccessToken(config);
  const url = `${creds.apiBaseUrl}/v1/products/${creds.productId}/submissions`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await res.json().catch(async () => ({ raw: await res.text() }));
  if (!res.ok) {
    throw new Error(`Edge status failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}
